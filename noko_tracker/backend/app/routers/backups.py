from __future__ import annotations

import os
import json
import sqlite3
import tempfile
import time
import uuid
from contextlib import closing
from datetime import datetime
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import TypeAdapter
from starlette.background import BackgroundTask
from starlette.concurrency import run_in_threadpool
from sqlalchemy import create_engine

from .. import models, schemas
from ..database import DATABASE_PATH, DATABASE_LOCK, engine, prepare_private_sqlite_file
from ..upload_limits import MAX_DATABASE_BYTES, copy_upload
from ..services.database_transfer import DATA_GROUPS, LEGACY_COLUMN_DEFAULTS, DataTransfer
from ..services.training_catalog import backfill_restored_training_catalog


router = APIRouter(prefix="/database", tags=["database"])

EXPECTED_TABLES = set(models.Base.metadata.tables)
# Added in 3.1.10; older backups have no reversible booking history.
BOOKING_TABLES = {"meal_inventory_bookings", "receipt_bookings"}
# Added in 3.1.15; older backups use the defaults from the current schema.
FOOD_NUTRIENT_COLUMNS = {"fiber_per_100g", "sugar_per_100g", "caffeine_mg_per_100g"}
UNIT_CONVERSION_COLUMNS = {"default_conversion_quantity", "default_conversion_unit"}
# Older backups may lack inserted rest days or ordered training plans.
CALENDAR_OPTIONAL_TABLES = {"calendar_event_shifts", "calendar_event_training_plans"}
CALENDAR_OPTIONAL_COLUMNS = {
    "calendar_events": {"cycle_training_days", "cycle_rest_days", "training_plan_id", "ics_uid", "ics_source", "ics_timezone"},
    "training_sessions": {"calendar_event_id", "calendar_occurrence_start_at"},
}
TRAINING_ALTERNATIVE_COLUMN = "alternative_exercise_name"
TRAINING_ALTERNATIVE_REFERENCE = "alternative_exercise_definition_id"
TRAINING_CATALOG_TABLE = "training_exercise_definitions"
TRAINING_CATALOG_COLUMNS = {"exercise_definition_id", "archived", "default_set_count"}
MAX_SQLITE_VALUE_BYTES = 12 * 1024 * 1024
RECIPE_SPICES_ADAPTER = TypeAdapter(schemas.RecipeSpices)

TRAINING_TABLES = {
    TRAINING_CATALOG_TABLE,
    "training_exercises",
    "training_plans",
    "training_session_sets",
    "training_sessions",
}


def sqlite_database_path() -> Path:
    if DATABASE_PATH is None:
        raise HTTPException(
            status_code=400,
            detail="Diese SQLite-Datenbank liegt nicht als Datei vor.",
        )
    return DATABASE_PATH


def backup_sqlite_database(source_path: Path, target_path: Path) -> None:
    target_path.parent.mkdir(parents=True, exist_ok=True)
    prepare_private_sqlite_file(target_path)
    source = sqlite3.connect(str(source_path))
    try:
        target = sqlite3.connect(str(target_path))
        try:
            source.backup(target)
        finally:
            target.close()
    finally:
        source.close()


def count_database_tables(
    connection: sqlite3.Connection,
    table_names: set[str],
) -> dict[str, int]:
    table_counts: dict[str, int] = {}
    for table_name in sorted(EXPECTED_TABLES.intersection(table_names)):
        count = connection.execute(f'SELECT COUNT(*) FROM "{table_name}"').fetchone()
        table_counts[table_name] = int(count[0] if count else 0)
    return table_counts


def validate_training_alternatives(connection: sqlite3.Connection) -> None:
    for first, last, named, total in connection.execute("""
        SELECT MIN(alternative_exercise_name COLLATE BINARY), MAX(alternative_exercise_name COLLATE BINARY),
               COUNT(alternative_exercise_name), COUNT(*)
        FROM training_session_sets
        GROUP BY session_id, exercise_id
    """):
        if named and (
            named != total or first != last or not isinstance(first, str)
            or not 1 <= len(first) <= 200 or first != first.strip()
        ):
            raise ValueError("Die Sicherung enthält ungültige Alternativübungen.")


def validate_training_catalog(connection: sqlite3.Connection, exercise_columns: set[str]) -> None:
    for (name,) in connection.execute("SELECT name FROM training_exercise_definitions"):
        if not isinstance(name, str) or not name.strip() or len(name) > 200:
            raise ValueError("Die Sicherung enthält einen ungültigen Übungsnamen.")
    if "exercise_definition_id" in exercise_columns and connection.execute("""
        SELECT 1 FROM training_exercises AS exercise
        JOIN training_plans AS plan ON plan.id = exercise.plan_id
        JOIN training_exercise_definitions AS definition ON definition.id = exercise.exercise_definition_id
        WHERE plan.user_id IS NOT definition.user_id
        LIMIT 1
    """).fetchone():
        raise ValueError("Eine Planübung verweist auf Übungsstammdaten eines anderen Profils.")


def validate_training_alternative_references(
    connection: sqlite3.Connection,
    columns_by_table: dict[str, set[str]],
) -> None:
    set_columns = columns_by_table["training_session_sets"]
    if TRAINING_ALTERNATIVE_REFERENCE not in set_columns:
        return
    snapshot_count = "COUNT(alternative_exercise_name)" if TRAINING_ALTERNATIVE_COLUMN in set_columns else "0"
    if connection.execute(f"""
        SELECT 1 FROM training_session_sets
        GROUP BY session_id, exercise_id
        HAVING COUNT(alternative_exercise_definition_id) > 0
           AND (COUNT(alternative_exercise_definition_id) != COUNT(*)
                OR MIN(alternative_exercise_definition_id) != MAX(alternative_exercise_definition_id)
                OR {snapshot_count} != COUNT(*))
        LIMIT 1
    """).fetchone():
        raise ValueError("Die Sicherung enthält uneinheitliche Ersatzübungen für dieselbe Planübung.")

    if connection.execute("""
        SELECT 1 FROM training_session_sets AS recorded
        JOIN training_sessions AS session ON session.id = recorded.session_id
        JOIN training_plans AS plan ON plan.id = session.plan_id
        JOIN training_exercise_definitions AS alternative ON alternative.id = recorded.alternative_exercise_definition_id
        WHERE plan.user_id IS NOT alternative.user_id OR session.user_id IS NOT alternative.user_id
        LIMIT 1
    """).fetchone():
        raise ValueError("Eine Ersatzübung verweist auf Übungsstammdaten eines anderen Profils.")
    original_reference = ""
    if "exercise_definition_id" in columns_by_table["training_exercises"]:
        original_reference = "OR planned.exercise_definition_id = recorded.alternative_exercise_definition_id"
    if connection.execute(f"""
        SELECT 1 FROM training_session_sets AS recorded
        JOIN training_sessions AS session ON session.id = recorded.session_id
        JOIN training_exercises AS planned ON planned.id = recorded.exercise_id
        WHERE recorded.alternative_exercise_definition_id IS NOT NULL
          AND (session.plan_id != planned.plan_id {original_reference})
        LIMIT 1
    """).fetchone():
        raise ValueError("Eine Ersatzübung ist einer ungültigen Planübung zugeordnet.")


def validate_sqlite_database(path: Path) -> tuple[dict[str, int], list[str]]:
    try:
        connection = sqlite3.connect(f"{path.resolve().as_uri()}?mode=ro", uri=True)
        try:
            connection.setlimit(sqlite3.SQLITE_LIMIT_LENGTH, MAX_SQLITE_VALUE_BYTES)
            connection.execute("PRAGMA trusted_schema=OFF")
            deadline = time.monotonic() + 10
            connection.set_progress_handler(lambda: int(time.monotonic() > deadline), 1000)
            objects = connection.execute("SELECT type, name, sql FROM sqlite_master").fetchall()
            if any(kind in {"trigger", "view"} or (sql and "CREATE VIRTUAL TABLE" in sql.upper()) for kind, name, sql in objects):
                raise ValueError("Sicherungen mit Triggern, Views oder virtuellen Tabellen sind nicht erlaubt.")
            integrity = connection.execute("PRAGMA integrity_check").fetchone()
            if not integrity or integrity[0] != "ok":
                raise ValueError("SQLite integrity_check fehlgeschlagen.")

            table_names = {
                row[0]
                for row in connection.execute(
                    "SELECT name FROM sqlite_master WHERE type = 'table'"
                )
            }
            missing_tables = sorted(EXPECTED_TABLES - table_names - BOOKING_TABLES - CALENDAR_OPTIONAL_TABLES - {
                "food_barcodes", "weight_trend_entries", TRAINING_CATALOG_TABLE,
            })
            if missing_tables:
                raise ValueError(
                    "Die Datenbank ist unvollstaendig oder nicht kompatibel. Fehlende Tabellen: "
                    + ", ".join(missing_tables)
                )

            columns_by_table = {}
            for table in models.Base.metadata.sorted_tables:
                if table.name not in table_names:
                    continue
                columns = {
                    row[1] for row in connection.execute(f'PRAGMA table_info("{table.name}")')
                }
                columns_by_table[table.name] = columns
                optional_columns = {"home_assistant_user_id", "target_weight_kg", "target_weight_date"} if table.name == "users" else set()
                optional_columns |= CALENDAR_OPTIONAL_COLUMNS.get(table.name, set())
                optional_columns.update(LEGACY_COLUMN_DEFAULTS.get(table.name, {}))
                if table.name == "foods":
                    optional_columns |= FOOD_NUTRIENT_COLUMNS
                if table.name == "food_conversions":
                    optional_columns.add("target_unit")
                if table.name == "product_units":
                    optional_columns |= UNIT_CONVERSION_COLUMNS
                if table.name == "training_session_sets":
                    optional_columns |= {TRAINING_ALTERNATIVE_COLUMN, TRAINING_ALTERNATIVE_REFERENCE}
                if table.name == "training_exercises":
                    optional_columns |= TRAINING_CATALOG_COLUMNS
                missing_columns = sorted(set(table.columns.keys()) - columns - optional_columns)
                if missing_columns:
                    raise ValueError(
                        f"Die Datenbank ist nicht kompatibel. Fehlende Spalten in {table.name}: "
                        + ", ".join(missing_columns)
                    )
                if table.name == "recipes" and "spices" in columns:
                    for spices, in connection.execute("SELECT spices FROM recipes"):
                        try:
                            entries = json.loads(spices)
                            if not isinstance(entries, list):
                                raise ValueError("Gewürze müssen als Liste gespeichert sein.")
                            RECIPE_SPICES_ADAPTER.validate_python(entries)
                        except (TypeError, ValueError) as exc:
                            raise ValueError("Die Sicherung enthält ungültige Gewürzangaben.") from exc
                if table.name == "training_session_sets" and TRAINING_ALTERNATIVE_COLUMN in columns:
                    validate_training_alternatives(connection)
                if table.name == "training_exercises" and "default_set_count" in columns and connection.execute("""
                    SELECT 1 FROM training_exercises
                    WHERE typeof(default_set_count) != 'integer' OR default_set_count NOT BETWEEN 1 AND 100
                    LIMIT 1
                """).fetchone():
                    raise ValueError("Die Sicherung enthält eine ungültige Anzahl an Standardsätzen.")
                if table.name == "product_units":
                    conversion_columns = [name if name in columns else "NULL" for name in (
                        "default_conversion_quantity", "default_conversion_unit",
                    )]
                    for quantity, unit in connection.execute(
                        f'SELECT {", ".join(conversion_columns)} FROM product_units'
                    ):
                        try:
                            schemas.ProductUnitCreate(
                                name="Import", default_conversion_quantity=quantity, default_conversion_unit=unit,
                            )
                        except ValueError as exc:
                            raise ValueError("Die Sicherung enthaelt eine ungueltige Standardumrechnung.") from exc

            if TRAINING_CATALOG_TABLE in table_names:
                validate_training_catalog(connection, columns_by_table["training_exercises"])
                validate_training_alternative_references(connection, columns_by_table)

            if connection.execute("PRAGMA foreign_key_check").fetchone():
                raise ValueError("Die Datenbank enthaelt ungueltige Datenverknuepfungen.")

            # Check the application's relationships even if the uploaded schema
            # omitted its FOREIGN KEY constraints. Identifiers come from our models.
            for table in models.Base.metadata.sorted_tables:
                if table.name not in table_names:
                    continue
                for foreign_key in table.foreign_keys:
                    parent = foreign_key.column
                    child = foreign_key.parent
                    if child.name not in columns_by_table[table.name]:
                        continue
                    if parent.table.name in table_names:
                        invalid_reference = connection.execute(
                            f'SELECT 1 FROM "{table.name}" AS child '
                            f'LEFT JOIN "{parent.table.name}" AS parent '
                            f'ON child."{child.name}" = parent."{parent.name}" '
                            f'WHERE child."{child.name}" IS NOT NULL '
                            f'AND parent."{parent.name}" IS NULL LIMIT 1'
                        ).fetchone()
                    else:
                        invalid_reference = connection.execute(
                            f'SELECT 1 FROM "{table.name}" WHERE "{child.name}" IS NOT NULL LIMIT 1'
                        ).fetchone()
                    if invalid_reference:
                        raise ValueError(
                            f"Ungueltige Datenverknuepfung: {table.name}.{child.name}."
                        )
            table_counts = count_database_tables(connection, table_names)
            if sum(table_counts.values()) > 200_000:
                raise ValueError("Die Sicherung enthaelt zu viele Datensaetze (maximal 200000).")
        finally:
            connection.close()
    except sqlite3.DatabaseError as exc:
        raise ValueError("Die hochgeladene Datei ist keine gueltige SQLite-Datenbank.") from exc

    extra_tables = sorted(table_names - EXPECTED_TABLES - {"sqlite_sequence", "sqlite_stat1", "sqlite_stat4", "noko_recipe_export"})
    warnings = ["Unbekannte Tabellen werden nicht uebernommen: " + ", ".join(extra_tables)] if extra_tables else []
    if BOOKING_TABLES - table_names:
        warnings.append("Diese aeltere Sicherung enthaelt keine vollstaendigen Buchungsnachweise. Alte Abbuchungen koennen nicht automatisch rueckgaengig gemacht werden.")
    return table_counts, warnings


def remove_sqlite_sidecars(path: Path) -> None:
    for suffix in ("-wal", "-shm", "-journal"):
        sidecar = Path(f"{path}{suffix}")
        if sidecar.exists():
            sidecar.unlink()


@router.get("/export")
def export_database():
    db_path = sqlite_database_path()
    if not db_path.exists():
        raise HTTPException(status_code=404, detail="Datenbankdatei wurde nicht gefunden.")

    timestamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    temp_file = tempfile.NamedTemporaryFile(
        delete=False,
        prefix=f"noko-tracker-{timestamp}-",
        suffix=".db",
    )
    temp_path = Path(temp_file.name)
    temp_file.close()

    try:
        with DATABASE_LOCK:
            backup_sqlite_database(db_path, temp_path)
        # Legacy credentials and HA access mappings never leave this installation.
        with closing(sqlite3.connect(temp_path)) as sanitized:
            sanitized.execute("PRAGMA secure_delete=ON")
            sanitized.execute("UPDATE users SET password='!', home_assistant_user_id=NULL")
            sanitized.commit()
            sanitized.execute("VACUUM")
    except sqlite3.DatabaseError as exc:
        temp_path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail="Datenbank konnte nicht exportiert werden.") from exc

    return FileResponse(
        temp_path,
        filename=f"noko-tracker-{timestamp}.db",
        media_type="application/vnd.sqlite3",
        headers={"Cache-Control": "no-store, private"},
        background=BackgroundTask(lambda: temp_path.unlink(missing_ok=True)),
    )


async def read_database_upload(file: UploadFile, callback):
    filename = Path(file.filename or "noko-tracker-import.db").name
    if not filename.lower().endswith((".db", ".sqlite", ".sqlite3")):
        raise HTTPException(
            status_code=422,
            detail="Bitte eine SQLite-Datenbank mit .db, .sqlite oder .sqlite3 hochladen.",
        )

    upload_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=Path(filename).suffix) as handle:
            upload_path = Path(handle.name)
            await copy_upload(file, handle, MAX_DATABASE_BYTES)
        return await run_in_threadpool(callback, upload_path, filename)
    finally:
        if upload_path:
            upload_path.unlink(missing_ok=True)


def is_recipe_export(connection):
    return connection.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='noko_recipe_export'").fetchone() is not None


@router.post("/preview", response_model=schemas.DatabaseImportPreview)
async def preview_database(file: UploadFile = File(...)):
    def inspect(path, filename):
        try:
            counts, warnings = validate_sqlite_database(path)
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc
        with closing(sqlite3.connect(f"{path.resolve().as_uri()}?mode=ro", uri=True)) as source:
            if is_recipe_export(source):
                raise HTTPException(422, "Rezeptdateien bitte unter Gerichte > Rezepte importieren laden.")
            return schemas.DatabaseImportPreview(
                filename=filename,
                groups=[schemas.DatabaseImportGroup(key=key, label=label, rows=sum(counts.get(table, 0) for table in tables)) for key, (label, tables) in DATA_GROUPS.items()],
                warnings=warnings,
            )
    return await read_database_upload(file, inspect)


def parse_selection(raw: str, item_type):
    try:
        value = json.loads(raw)
        if not isinstance(value, list) or any(type(item) is not item_type for item in value):
            raise ValueError()
        return list(dict.fromkeys(value))
    except (ValueError, TypeError) as exc:
        raise HTTPException(422, "Ungueltige Importauswahl.") from exc


@router.post("/import", response_model=schemas.DatabaseImportResult)
async def import_database(
    file: UploadFile = File(...),
    mode: Annotated[Literal["full", "selected"], Form()] = "full",
    groups: Annotated[str, Form()] = "[]",
):
    selected_groups = parse_selection(groups, str)
    if mode not in {"full", "selected"}:
        raise HTTPException(422, "Unbekannter Importmodus.")
    if mode == "selected" and (not selected_groups or set(selected_groups) - DATA_GROUPS.keys()):
        raise HTTPException(422, "Bitte gueltige Datenbereiche zum Ersetzen auswaehlen.")
    db_path = sqlite_database_path()
    return await read_database_upload(file, lambda path, filename: restore_database(
        path, db_path, filename, mode=mode, groups=selected_groups,
    ))


def restore_database(upload_path: Path, db_path: Path, filename: str, *, mode="full", groups=None, recipe_ids=None):
    try:
        table_counts, warnings = validate_sqlite_database(upload_path)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    timestamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    backup_path = db_path.with_name(f"{db_path.name}.backup-{timestamp}")
    clean_path = db_path.with_name(f".noko-restore-{uuid.uuid4().hex}.db")
    clean_engine = None
    try:
        db_path.parent.mkdir(parents=True, exist_ok=True)
        prepare_private_sqlite_file(clean_path)
        clean_engine = create_engine("sqlite:///" + clean_path.as_posix())
        models.Base.metadata.create_all(clean_engine)
        clean_engine.dispose()
        with DATABASE_LOCK:
            if mode != "full":
                backup_sqlite_database(db_path, clean_path)
                with closing(sqlite3.connect(f"{upload_path.resolve().as_uri()}?mode=ro", uri=True)) as source, closing(sqlite3.connect(clean_path)) as target:
                    source.setlimit(sqlite3.SQLITE_LIMIT_LENGTH, MAX_SQLITE_VALUE_BYTES)
                    source.execute("PRAGMA trusted_schema=OFF")
                    if is_recipe_export(source) and mode != "recipes":
                        raise ValueError("Eine Rezeptdatei kann nur zum Hinzufuegen von Rezepten verwendet werden.")
                    transfer = DataTransfer(source, target, recipe_only=mode == "recipes")
                    if mode == "recipes":
                        transfer.add_recipes(recipe_ids)
                    else:
                        transfer.replace_groups(groups)
                    target.commit()
                    table_counts = dict(transfer.counts)
                    warnings += transfer.warnings
                engine.dispose()
                backup_sqlite_database(db_path, backup_path)
                remove_sqlite_sidecars(db_path)
                os.replace(clean_path, db_path)
                engine.dispose()
                return schemas.DatabaseImportResult(
                    filename=filename, backup_path=str(backup_path), imported_tables=table_counts,
                    message="Ausgewaehlte Rezepte hinzugefuegt." if mode == "recipes" else "Ausgewaehlte Datenbereiche ersetzt.",
                    training_rows=sum(table_counts.get(table, 0) for table in TRAINING_TABLES), warnings=warnings,
                )
            bindings = {}
            if db_path.exists():
                with closing(sqlite3.connect(db_path)) as current:
                    bindings = dict(current.execute("SELECT username, home_assistant_user_id FROM users WHERE home_assistant_user_id IS NOT NULL"))
            source = sqlite3.connect(f"{upload_path.resolve().as_uri()}?mode=ro", uri=True)
            target = sqlite3.connect(clean_path)
            try:
                if is_recipe_export(source):
                    raise ValueError("Eine Rezeptdatei kann nur zum Hinzufuegen von Rezepten verwendet werden.")
                source.setlimit(sqlite3.SQLITE_LIMIT_LENGTH, MAX_SQLITE_VALUE_BYTES)
                source.execute("PRAGMA trusted_schema=OFF")
                target.execute("PRAGMA foreign_keys=ON")
                for table in models.Base.metadata.sorted_tables:
                    if table.name not in table_counts:
                        continue
                    source_columns = {row[1] for row in source.execute(f'PRAGMA table_info("{table.name}")')}
                    columns = [column.name for column in table.columns
                               if column.name in source_columns and column.name != "home_assistant_user_id"]
                    missing_defaults = {
                        name: value for name, value in LEGACY_COLUMN_DEFAULTS.get(table.name, {}).items()
                        if name not in source_columns
                    }
                    source_names = ", ".join(f'"{name}"' for name in columns)
                    target_columns = columns + list(missing_defaults)
                    target_names = ", ".join(f'"{name}"' for name in target_columns)
                    placeholders = ", ".join("?" for _ in target_columns)
                    for row in source.execute(f'SELECT {source_names} FROM "{table.name}"'):
                        values = [*row, *missing_defaults.values()]
                        if table.name == "users":
                            values[columns.index("password")] = "!"
                        target.execute(f'INSERT INTO "{table.name}" ({target_names}) VALUES ({placeholders})', values)
                for username, ha_id in bindings.items():
                    target.execute("UPDATE users SET home_assistant_user_id=? WHERE username=?", (ha_id, username))
                created_definitions = backfill_restored_training_catalog(source, target)
                table_counts[TRAINING_CATALOG_TABLE] = table_counts.get(TRAINING_CATALOG_TABLE, 0) + created_definitions
                target.commit()
            finally:
                source.close()
                target.close()
            engine.dispose()
            if db_path.exists():
                backup_sqlite_database(db_path, backup_path)
            remove_sqlite_sidecars(db_path)
            os.replace(clean_path, db_path)
            engine.dispose()
    except sqlite3.IntegrityError as exc:
        raise HTTPException(422, "Die Sicherung verletzt Datenregeln. Die bisherige Datenbank bleibt erhalten.") from exc
    except (ValueError, TypeError, KeyError) as exc:
        raise HTTPException(422, str(exc)) from exc
    except (OSError, sqlite3.DatabaseError) as exc:
        raise HTTPException(status_code=500, detail="Datenbank konnte nicht importiert werden.") from exc
    finally:
        if clean_engine:
            clean_engine.dispose()
        clean_path.unlink(missing_ok=True)

    return schemas.DatabaseImportResult(
        filename=filename,
        backup_path=str(backup_path) if backup_path.exists() else None,
        imported_tables=table_counts,
        message="Datenbank importiert. Bitte die Seite neu laden.",
        training_rows=sum(
            table_counts.get(table_name, 0) for table_name in TRAINING_TABLES
        ),
        warnings=warnings,
    )
