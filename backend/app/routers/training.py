from collections import defaultdict

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload
from pydantic import ValidationError

from .. import crud, models, schemas
from ..database import get_db
from ..services.calendar_schedule import ensure_occurrence_slot
from ..services.training_catalog import normalize_training_exercise_name


plans_router = APIRouter(prefix="/training/plans", tags=["training"])
sessions_router = APIRouter(prefix="/training/sessions", tags=["training"])
exercises_router = APIRouter(prefix="/training/exercises", tags=["training"])
exercise_definitions_router = APIRouter(prefix="/training/exercise-definitions", tags=["training"])


def ensure_user_exists(db: Session, user_id: int | None) -> None:
    if user_id is not None and crud.get(db, models.User, user_id) is None:
        raise HTTPException(status_code=404, detail="User not found")


def get_plan_or_404(db: Session, plan_id: int) -> models.TrainingPlan:
    plan = crud.get(db, models.TrainingPlan, plan_id)
    if plan is None:
        raise HTTPException(status_code=404, detail="Training plan not found")
    return plan


def get_exercise_or_404(db: Session, exercise_id: int) -> models.TrainingExercise:
    exercise = crud.get(db, models.TrainingExercise, exercise_id)
    if exercise is None:
        raise HTTPException(status_code=404, detail="Training exercise not found")
    return exercise


def get_exercise_definition_or_404(db: Session, definition_id: int) -> models.TrainingExerciseDefinition:
    definition = crud.get(db, models.TrainingExerciseDefinition, definition_id)
    if definition is None:
        raise HTTPException(404, "Übung nicht gefunden.")
    return definition


def find_exercise_definition(db: Session, user_id: int | None, name: str):
    key = normalize_training_exercise_name(name)
    definitions = (
        db.query(models.TrainingExerciseDefinition)
        .filter(models.TrainingExerciseDefinition.user_id == user_id)
        .order_by(models.TrainingExerciseDefinition.id)
    )
    return next((definition for definition in definitions if normalize_training_exercise_name(definition.name) == key), None)


def resolve_exercise_definition(
    db: Session,
    plan: models.TrainingPlan,
    definition_id: int | None,
    legacy_name: str | None,
) -> models.TrainingExerciseDefinition:
    if definition_id is not None:
        definition = get_exercise_definition_or_404(db, definition_id)
        if definition.user_id != plan.user_id:
            raise HTTPException(422, "Trainingsplan und Übung müssen zum selben Profil gehören.")
        return definition

    if legacy_name is None:
        raise HTTPException(422, "Bitte eine Übung auswählen oder einen Übungsnamen eingeben.")
    definition = find_exercise_definition(db, plan.user_id, legacy_name)
    if definition is None:
        definition = models.TrainingExerciseDefinition(name=legacy_name, user_id=plan.user_id)
        db.add(definition)
        db.flush()
    return definition


def add_plan_exercise(
    db: Session,
    plan: models.TrainingPlan,
    data: schemas.TrainingExerciseCreate,
    position: int,
) -> models.TrainingExercise:
    definition = resolve_exercise_definition(db, plan, data.exercise_definition_id, data.name)
    exercise = models.TrainingExercise(
        plan=plan, exercise_definition=definition,
        name=definition.name, notes=data.notes, position=position, default_set_count=data.default_set_count,
    )
    db.add(exercise)
    return exercise


def exercise_has_history(db: Session, exercise_id: int) -> bool:
    return db.scalar(
        select(models.TrainingSessionSet.__table__.c.id)
        .where(models.TrainingSessionSet.__table__.c.exercise_id == exercise_id)
        .limit(1)
    ) is not None


def get_session_or_404(db: Session, session_id: int) -> models.TrainingSession:
    training_session = crud.get(db, models.TrainingSession, session_id)
    if training_session is None:
        raise HTTPException(status_code=404, detail="Training session not found")
    return training_session


def effective_session_user_id(db: Session, user_id: int | None) -> int | None:
    principal = db.info.get("principal")
    if user_id is None and principal and not principal.is_admin:
        return principal.user_id
    return user_id


def prepare_session_sets(
    db: Session,
    plan: models.TrainingPlan,
    user_id: int | None,
    sets: list[schemas.TrainingSessionSetCreate],
    retained_sets: tuple[models.TrainingSessionSet, ...] = (),
) -> list[dict]:
    if not sets:
        raise HTTPException(status_code=422, detail="Training session needs at least one set")

    exercise_ids = {set_in.exercise_id for set_in in sets}
    retained_by_index = defaultdict(list)
    for row in retained_sets:
        retained_by_index[row.exercise_id, row.set_index].append(row)
    exercise_definitions = dict(
        db.query(models.TrainingExercise.id, models.TrainingExercise.exercise_definition_id)
        .filter(models.TrainingExercise.plan_id == plan.id)
        .filter(models.TrainingExercise.id.in_(exercise_ids))
        .filter(or_(
            models.TrainingExercise.archived.is_(False),
            models.TrainingExercise.id.in_({row.exercise_id for row in retained_sets}),
        ))
        .all()
    )
    invalid_ids = sorted(exercise_ids - exercise_definitions.keys())
    if invalid_ids:
        raise HTTPException(
            status_code=422,
            detail=f"Exercises do not belong to this plan: {', '.join(map(str, invalid_ids))}",
        )

    requested_ids = {row.alternative_exercise_definition_id for row in sets} - {None}
    lookup_names = any(row.alternative_exercise_name and row.alternative_exercise_definition_id is None for row in sets)
    definitions_by_id = {}
    definitions_by_name = {}
    same_profile = effective_session_user_id(db, user_id) == plan.user_id
    if requested_ids and not same_profile:
        raise HTTPException(422, "Training und Übungsstammdaten müssen zum selben Profil gehören.")
    if same_profile and (requested_ids or lookup_names):
        query = db.query(models.TrainingExerciseDefinition).filter_by(user_id=plan.user_id)
        if not lookup_names:
            query = query.filter(models.TrainingExerciseDefinition.id.in_(requested_ids))
        for definition in query:
            definitions_by_id[definition.id] = definition
            definitions_by_name.setdefault(normalize_training_exercise_name(definition.name), []).append(definition)

    alternatives: dict[int, tuple[int | None, str | None]] = {}
    prepared = []
    for set_in in sets:
        definition_id = set_in.alternative_exercise_definition_id
        requested_name = set_in.alternative_exercise_name
        definition = definitions_by_id.get(definition_id)
        legacy_name = None
        if definition_id is None and requested_name is not None:
            name_key = normalize_training_exercise_name(requested_name)
            candidates = retained_by_index.get((set_in.exercise_id, set_in.set_index), [])
            for index, retained in enumerate(candidates):
                if (
                    not retained.alternative_exercise_name
                    or name_key != normalize_training_exercise_name(retained.alternative_exercise_name)
                ):
                    continue
                candidates.pop(index)
                if retained.alternative_exercise_definition_id is None:
                    legacy_name = retained.alternative_exercise_name
                else:
                    definition = definitions_by_id.get(retained.alternative_exercise_definition_id)
                break
            if definition is None and legacy_name is None:
                matches = definitions_by_name.get(name_key, [])
                if len(matches) == 1:
                    definition = matches[0]
        if (definition_id is not None or requested_name is not None) and definition is None and legacy_name is None:
            raise HTTPException(422, "Bitte eine alternative Übung aus deinen Stammdaten wählen.")
        if definition is not None and definition.id == exercise_definitions[set_in.exercise_id]:
            raise HTTPException(422, "Die alternative Übung muss sich von der Planübung unterscheiden.")
        alternative = (
            (definition.id, definition.name) if definition is not None else (None, legacy_name)
        )
        if alternatives.setdefault(set_in.exercise_id, alternative) != alternative:
            raise HTTPException(422, "Wähle für alle Sätze derselben Planübung dieselbe Alternative.")
        prepared.append({
            **set_in.model_dump(),
            "alternative_exercise_definition_id": alternative[0],
            "alternative_exercise_name": alternative[1],
        })

    return prepared


def validate_calendar_link(
    db: Session,
    data: schemas.TrainingSessionBase,
    plan: models.TrainingPlan,
    session_id: int | None = None,
) -> None:
    if data.calendar_event_id is None:
        if data.calendar_occurrence_start_at is not None:
            raise HTTPException(422, "Zum Kalenderzeitpunkt fehlt der Kalendertermin.")
        return
    if data.calendar_occurrence_start_at is None:
        raise HTTPException(422, "Bitte den Kalenderzeitpunkt des Trainings angeben.")
    event = db.query(models.CalendarEvent).filter(models.CalendarEvent.id == data.calendar_event_id).first()
    if event is None:
        raise HTTPException(404, "Kalendertermin nicht gefunden.")
    user_id = effective_session_user_id(db, data.user_id)
    if user_id != event.user_id or user_id != plan.user_id:
        raise HTTPException(422, "Training und Kalendertermin muessen zum gleichen Profil gehoeren.")
    plan_ids = event.training_plan_ids
    if not plan_ids:
        raise HTTPException(404, "Der verknüpfte Trainingsplan ist nicht verfügbar.")
    target, slot = ensure_occurrence_slot(event, data.calendar_occurrence_start_at)
    if plan_ids[slot % len(plan_ids)] != plan.id:
        raise HTTPException(422, "Das Training muss den für diesen Termin vorgesehenen Plan verwenden.")
    query = db.query(models.TrainingSession).filter(
        models.TrainingSession.calendar_event_id == event.id,
        models.TrainingSession.calendar_occurrence_start_at == target,
    )
    if session_id is not None:
        query = query.filter(models.TrainingSession.id != session_id)
    if query.first():
        raise HTTPException(409, "Dieses Training wurde bereits protokolliert.")
    data.calendar_occurrence_start_at = target


def plan_in_rotation(db: Session, plan_id: int) -> bool:
    return db.query(models.CalendarEventTrainingPlan.id).filter_by(plan_id=plan_id).first() is not None


@exercise_definitions_router.get("", response_model=list[schemas.TrainingExerciseDefinitionRead])
def list_training_exercise_definitions(
    user_id: int | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(500, ge=1, le=500),
    db: Session = Depends(get_db),
):
    query = db.query(models.TrainingExerciseDefinition)
    if user_id is not None:
        query = query.filter(models.TrainingExerciseDefinition.user_id == user_id)
    return query.order_by(models.TrainingExerciseDefinition.name, models.TrainingExerciseDefinition.id).offset(skip).limit(limit).all()


@exercise_definitions_router.post(
    "", response_model=schemas.TrainingExerciseDefinitionRead, status_code=status.HTTP_201_CREATED
)
def create_training_exercise_definition(
    exercise_in: schemas.TrainingExerciseDefinitionCreate,
    db: Session = Depends(get_db),
):
    principal = db.info.get("principal")
    user_id = exercise_in.user_id
    if user_id is None and principal and not principal.is_admin:
        user_id = principal.user_id
    ensure_user_exists(db, user_id)
    if find_exercise_definition(db, user_id, exercise_in.name):
        raise HTTPException(409, "Eine Übung mit diesem Namen ist bereits vorhanden.")
    return crud.create(db, models.TrainingExerciseDefinition, exercise_in.model_copy(update={"user_id": user_id}))


@exercise_definitions_router.patch("/{definition_id}", response_model=schemas.TrainingExerciseDefinitionRead)
def update_training_exercise_definition(
    definition_id: int,
    exercise_in: schemas.TrainingExerciseDefinitionUpdate,
    db: Session = Depends(get_db),
):
    definition = get_exercise_definition_or_404(db, definition_id)
    if exercise_in.name is not None:
        existing = find_exercise_definition(db, definition.user_id, exercise_in.name)
        if existing and existing.id != definition.id:
            raise HTTPException(409, "Eine Übung mit diesem Namen ist bereits vorhanden.")
    return crud.update(db, definition, exercise_in)


@exercise_definitions_router.delete("/{definition_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_training_exercise_definition(definition_id: int, db: Session = Depends(get_db)):
    definition = get_exercise_definition_or_404(db, definition_id)
    slot = models.TrainingExercise.__table__
    session_set = models.TrainingSessionSet.__table__
    used_by_plan = select(slot.c.id).where(slot.c.exercise_definition_id == definition.id).exists()
    used_as_alternative = select(session_set.c.id).where(
        session_set.c.alternative_exercise_definition_id == definition.id
    ).exists()
    if db.scalar(select(or_(used_by_plan, used_as_alternative))):
        raise HTTPException(409, "Die Übung wird in einem Trainingsplan oder in protokollierten Einheiten verwendet.")
    crud.delete(db, definition)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@plans_router.get("", response_model=list[schemas.TrainingPlanRead])
def list_training_plans(
    user_id: int | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(500, ge=1, le=500),
    db: Session = Depends(get_db),
):
    query = db.query(models.TrainingPlan).options(
        selectinload(models.TrainingPlan.exercises).selectinload(models.TrainingExercise.exercise_definition)
    )
    if user_id is not None:
        query = query.filter(models.TrainingPlan.user_id == user_id)
    return (
        query.order_by(models.TrainingPlan.name, models.TrainingPlan.id)
        .offset(skip)
        .limit(limit)
        .all()
    )


@plans_router.post("", response_model=schemas.TrainingPlanRead, status_code=status.HTTP_201_CREATED)
def create_training_plan(
    plan_in: schemas.TrainingPlanCreate,
    db: Session = Depends(get_db),
):
    ensure_user_exists(db, plan_in.user_id)
    plan = models.TrainingPlan(**plan_in.model_dump(exclude={"exercises"}))
    db.add(plan)
    db.flush()
    for index, exercise_in in enumerate(plan_in.exercises):
        add_plan_exercise(db, plan, exercise_in, exercise_in.position or index)
    db.commit()
    db.refresh(plan)
    return plan


@plans_router.patch("/{plan_id}", response_model=schemas.TrainingPlanRead)
def update_training_plan(
    plan_id: int,
    plan_in: schemas.TrainingPlanUpdate,
    db: Session = Depends(get_db),
):
    plan = get_plan_or_404(db, plan_id)
    ensure_user_exists(db, plan_in.user_id)
    if "user_id" in plan_in.model_fields_set and plan_in.user_id != plan.user_id:
        if plan.calendar_events or plan_in_rotation(db, plan.id):
            raise HTTPException(409, "Ein im Kalender verknüpfter Trainingsplan muss im selben Profil bleiben.")
        if any(exercise.exercise_definition_id is not None for exercise in plan.exercises):
            raise HTTPException(409, "Ein Trainingsplan mit verknüpften Übungen muss im selben Profil bleiben.")
    return crud.update(db, plan, plan_in)


@plans_router.delete("/{plan_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_training_plan(plan_id: int, db: Session = Depends(get_db)):
    plan = get_plan_or_404(db, plan_id)
    if plan_in_rotation(db, plan.id):
        raise HTTPException(409, "Entferne den Trainingsplan zuerst aus der Kalenderrotation.")
    crud.delete(db, plan)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@plans_router.post(
    "/{plan_id}/exercises",
    response_model=schemas.TrainingExerciseRead,
    status_code=status.HTTP_201_CREATED,
)
def create_training_exercise(
    plan_id: int,
    exercise_in: schemas.TrainingExerciseCreate,
    db: Session = Depends(get_db),
):
    plan = get_plan_or_404(db, plan_id)
    exercise = add_plan_exercise(db, plan, exercise_in, exercise_in.position)
    db.commit()
    db.refresh(exercise)
    return exercise


@exercises_router.patch("/{exercise_id}", response_model=schemas.TrainingExerciseRead)
def update_training_exercise(
    exercise_id: int,
    exercise_in: schemas.TrainingExerciseUpdate,
    db: Session = Depends(get_db),
):
    exercise = get_exercise_or_404(db, exercise_id)
    if exercise_in.exercise_definition_id is not None or exercise_in.name is not None:
        if exercise_has_history(db, exercise.id) and (
            (exercise_in.exercise_definition_id is not None and
             exercise_in.exercise_definition_id != exercise.exercise_definition_id) or
            (exercise_in.exercise_definition_id is None and
             normalize_training_exercise_name(exercise_in.name) != normalize_training_exercise_name(exercise.resolved_name))
        ):
            raise HTTPException(409, "Die Übung wurde bereits protokolliert. Entferne sie aus dem Plan und füge die neue Übung hinzu.")
        exercise.exercise_definition = resolve_exercise_definition(
            db, exercise.plan, exercise_in.exercise_definition_id, exercise_in.name
        )
        exercise.name = exercise.exercise_definition.name
    for field in ("notes", "position", "default_set_count"):
        if field in exercise_in.model_fields_set:
            setattr(exercise, field, getattr(exercise_in, field))
    db.commit()
    db.refresh(exercise)
    return exercise


@exercises_router.delete("/{exercise_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_training_exercise(exercise_id: int, db: Session = Depends(get_db)):
    exercise = get_exercise_or_404(db, exercise_id)
    if exercise_has_history(db, exercise.id):
        exercise.archived = True
        db.commit()
    else:
        crud.delete(db, exercise)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@sessions_router.get("", response_model=list[schemas.TrainingSessionRead])
def list_training_sessions(
    user_id: int | None = None,
    plan_id: int | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(500, ge=1, le=500),
    db: Session = Depends(get_db),
):
    query = db.query(models.TrainingSession).options(
        selectinload(models.TrainingSession.plan),
        selectinload(models.TrainingSession.sets)
        .selectinload(models.TrainingSessionSet.exercise)
        .selectinload(models.TrainingExercise.exercise_definition),
        selectinload(models.TrainingSession.sets).selectinload(models.TrainingSessionSet.alternative_exercise_definition),
    )
    if user_id is not None:
        query = query.filter(models.TrainingSession.user_id == user_id)
    if plan_id is not None:
        query = query.filter(models.TrainingSession.plan_id == plan_id)
    return (
        query.order_by(models.TrainingSession.trained_at.desc(), models.TrainingSession.id.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )


@sessions_router.post(
    "",
    response_model=schemas.TrainingSessionRead,
    status_code=status.HTTP_201_CREATED,
)
def create_training_session(
    session_in: schemas.TrainingSessionCreate,
    db: Session = Depends(get_db),
):
    plan = get_plan_or_404(db, session_in.plan_id)
    ensure_user_exists(db, session_in.user_id)
    sets = prepare_session_sets(db, plan, session_in.user_id, session_in.sets)
    validate_calendar_link(db, session_in, plan)

    training_session = models.TrainingSession(
        **session_in.model_dump(exclude={"sets"})
    )
    db.add(training_session)
    db.flush()
    for index, set_data in enumerate(sets, start=1):
        set_data["set_index"] = set_data.get("set_index") or index
        training_session.sets.append(models.TrainingSessionSet(**set_data))
    db.commit()
    db.refresh(training_session)
    return training_session


@sessions_router.patch("/{session_id}", response_model=schemas.TrainingSessionRead)
def update_training_session(
    session_id: int,
    session_in: schemas.TrainingSessionUpdate,
    db: Session = Depends(get_db),
):
    training_session = get_session_or_404(db, session_id)
    merged_data = {name: getattr(training_session, name) for name in schemas.TrainingSessionBase.model_fields}
    merged_data.update(session_in.model_dump(exclude_unset=True, exclude={"sets"}))
    if "calendar_event_id" in session_in.model_fields_set and session_in.calendar_event_id is None:
        merged_data["calendar_occurrence_start_at"] = None
    try:
        merged = schemas.TrainingSessionBase.model_validate(merged_data)
    except ValidationError as exc:
        raise HTTPException(422, str(exc)) from exc
    plan_id = merged.plan_id
    plan = get_plan_or_404(db, plan_id)
    ensure_user_exists(db, merged.user_id)
    validate_calendar_link(db, merged, plan, training_session.id)

    # Validate all input before modifying persistent rows; invalid sets must not
    # leak a partially changed session into a caller's next transaction.
    same_profile = effective_session_user_id(db, merged.user_id) == training_session.user_id
    same_plan = plan_id == training_session.plan_id
    replacement_sets = None
    if session_in.sets is not None:
        replacement_sets = prepare_session_sets(
            db, plan, merged.user_id, session_in.sets,
            tuple(training_session.sets) if same_profile and same_plan else (),
        )
    elif not same_plan or (not same_profile and any(row.alternative_exercise_definition_id for row in training_session.sets)):
        existing_sets = [schemas.TrainingSessionSetCreate.model_validate(row, from_attributes=True) for row in training_session.sets]
        prepare_session_sets(db, plan, merged.user_id, existing_sets)

    update_data = session_in.model_dump(exclude_unset=True, exclude={"sets"})
    if "calendar_event_id" in update_data or "calendar_occurrence_start_at" in update_data:
        update_data["calendar_occurrence_start_at"] = merged.calendar_occurrence_start_at
    for field, value in update_data.items():
        setattr(training_session, field, value)

    if replacement_sets is not None:
        training_session.sets.clear()
        db.flush()
        for index, set_data in enumerate(replacement_sets, start=1):
            set_data["set_index"] = set_data.get("set_index") or index
            training_session.sets.append(models.TrainingSessionSet(**set_data))

    db.add(training_session)
    db.commit()
    db.refresh(training_session)
    return training_session


@sessions_router.delete("/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_training_session(session_id: int, db: Session = Depends(get_db)):
    training_session = get_session_or_404(db, session_id)
    crud.delete(db, training_session)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@exercises_router.get(
    "/{exercise_id}/results",
    response_model=list[schemas.TrainingExerciseResultRead],
)
def list_training_exercise_results(
    exercise_id: int,
    sort: str = Query("date-desc", pattern="^(date-desc|weight-desc|reps-desc|volume-desc)$"),
    user_id: int | None = None,
    limit: int = Query(500, ge=1, le=500),
    db: Session = Depends(get_db),
):
    exercise = get_exercise_or_404(db, exercise_id)
    query = (
        db.query(models.TrainingSessionSet)
        .join(models.TrainingSession)
        .join(models.TrainingPlan)
        .options(
            selectinload(models.TrainingSessionSet.session).selectinload(models.TrainingSession.plan),
            selectinload(models.TrainingSessionSet.exercise).selectinload(models.TrainingExercise.exercise_definition),
            selectinload(models.TrainingSessionSet.alternative_exercise_definition),
        )
        .filter(models.TrainingSessionSet.exercise_id == exercise.id)
    )
    if user_id is not None:
        query = query.filter(models.TrainingSession.user_id == user_id)

    results = [
        {
            "set_id": set_row.id,
            "session_id": set_row.session_id,
            "plan_id": set_row.session.plan_id,
            "plan_name": set_row.session.plan.name,
            "trained_at": set_row.session.trained_at,
            "exercise_id": set_row.exercise_id,
            "exercise_name": set_row.exercise.resolved_name,
            "alternative_exercise_definition_id": set_row.alternative_exercise_definition_id,
            "alternative_exercise_definition": set_row.alternative_exercise_definition,
            "alternative_exercise_name": set_row.alternative_exercise_name,
            "set_index": set_row.set_index,
            "weight_kg": set_row.weight_kg,
            "reps": set_row.reps,
            "volume": round(set_row.weight_kg * set_row.reps, 2),
            "notes": set_row.notes,
        }
        for set_row in query.all()
    ]

    sorters = {
        "date-desc": lambda item: (item["trained_at"], item["session_id"], item["set_index"]),
        "weight-desc": lambda item: (item["weight_kg"], item["reps"], item["trained_at"]),
        "reps-desc": lambda item: (item["reps"], item["weight_kg"], item["trained_at"]),
        "volume-desc": lambda item: (item["volume"], item["weight_kg"], item["trained_at"]),
    }
    return sorted(results, key=sorters[sort], reverse=True)[:limit]
