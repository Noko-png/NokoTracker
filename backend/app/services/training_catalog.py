import sqlite3
import unicodedata


def normalize_training_exercise_name(name: str) -> str:
    return " ".join(unicodedata.normalize("NFKC", name).split()).casefold()


def backfill_training_exercise_definitions(connection: sqlite3.Connection) -> int:
    """Give legacy plan slots a catalog entry while keeping their IDs and notes."""
    slots = connection.execute("""
        SELECT exercise.id, exercise.name, plan.user_id, exercise.created_at, exercise.updated_at
        FROM training_exercises AS exercise
        JOIN training_plans AS plan ON plan.id = exercise.plan_id
        WHERE exercise.exercise_definition_id IS NULL
        ORDER BY exercise.id
    """).fetchall()
    if not slots:
        return 0

    definitions = {}
    for definition_id, name, user_id in connection.execute(
        "SELECT id, name, user_id FROM training_exercise_definitions ORDER BY id"
    ):
        definitions.setdefault((user_id, normalize_training_exercise_name(name)), definition_id)

    created = 0
    for slot_id, old_name, user_id, created_at, updated_at in slots:
        name = old_name.strip()[:200] if isinstance(old_name, str) else ""
        if not name:
            name = f"Übung {slot_id}"
        key = (user_id, normalize_training_exercise_name(name))
        definition_id = definitions.get(key)
        if definition_id is None:
            cursor = connection.execute("""
                INSERT INTO training_exercise_definitions (name, user_id, created_at, updated_at)
                VALUES (?, ?, ?, ?)
            """, (name, user_id, created_at, updated_at))
            definition_id = cursor.lastrowid
            definitions[key] = definition_id
            created += 1
        connection.execute(
            "UPDATE training_exercises SET exercise_definition_id=? WHERE id=?",
            (definition_id, slot_id),
        )
    return created


def backfill_training_alternative_definitions(connection: sqlite3.Connection) -> None:
    """Resolve unambiguous legacy names without changing the historical labels."""
    definitions: dict[tuple[int | None, str], int | None] = {}
    for definition_id, name, user_id in connection.execute(
        "SELECT id, name, user_id FROM training_exercise_definitions"
    ):
        key = (user_id, normalize_training_exercise_name(name))
        definitions[key] = None if key in definitions else definition_id

    updates = []
    for set_id, name, user_id, planned_definition_id in connection.execute("""
        SELECT recorded.id, recorded.alternative_exercise_name, session.user_id, planned.exercise_definition_id
        FROM training_session_sets AS recorded
        JOIN training_sessions AS session ON session.id = recorded.session_id
        JOIN training_exercises AS planned ON planned.id = recorded.exercise_id AND planned.plan_id = session.plan_id
        JOIN training_plans AS plan ON plan.id = session.plan_id
        WHERE recorded.alternative_exercise_definition_id IS NULL
          AND recorded.alternative_exercise_name IS NOT NULL
          AND plan.user_id IS session.user_id
    """):
        if not isinstance(name, str):
            continue
        definition_id = definitions.get((user_id, normalize_training_exercise_name(name)))
        if definition_id is not None and definition_id != planned_definition_id:
            updates.append((definition_id, set_id))
    connection.executemany(
        "UPDATE training_session_sets SET alternative_exercise_definition_id=? WHERE id=?",
        updates,
    )


def backfill_restored_training_catalog(source: sqlite3.Connection, target: sqlite3.Connection) -> int:
    created = backfill_training_exercise_definitions(target)
    if not any(
        row[1] == "alternative_exercise_definition_id"
        for row in source.execute("PRAGMA table_info(training_session_sets)")
    ):
        backfill_training_alternative_definitions(target)
    return created


def migrate_training_exercise_catalog(connection: sqlite3.Connection) -> None:
    columns = {row[1] for row in connection.execute("PRAGMA table_info(training_exercises)")}
    if "exercise_definition_id" not in columns:
        connection.execute("""
            ALTER TABLE training_exercises ADD COLUMN exercise_definition_id INTEGER
                REFERENCES training_exercise_definitions(id) ON DELETE RESTRICT
        """)
    if "archived" not in columns:
        connection.execute("ALTER TABLE training_exercises ADD COLUMN archived BOOLEAN NOT NULL DEFAULT 0")
    if "default_set_count" not in columns:
        connection.execute("""
            ALTER TABLE training_exercises ADD COLUMN default_set_count INTEGER NOT NULL DEFAULT 3
                CHECK (typeof(default_set_count) = 'integer' AND default_set_count BETWEEN 1 AND 100)
        """)
    connection.execute("""
        CREATE INDEX IF NOT EXISTS ix_training_exercises_exercise_definition_id
        ON training_exercises(exercise_definition_id)
    """)
    backfill_training_exercise_definitions(connection)

    set_columns = {row[1] for row in connection.execute("PRAGMA table_info(training_session_sets)")}
    if "alternative_exercise_definition_id" not in set_columns:
        connection.execute("""
            ALTER TABLE training_session_sets ADD COLUMN alternative_exercise_definition_id INTEGER
                REFERENCES training_exercise_definitions(id) ON DELETE RESTRICT
        """)
        backfill_training_alternative_definitions(connection)
    connection.execute("""
        CREATE INDEX IF NOT EXISTS ix_training_session_sets_alternative_exercise_definition_id
        ON training_session_sets(alternative_exercise_definition_id)
    """)
