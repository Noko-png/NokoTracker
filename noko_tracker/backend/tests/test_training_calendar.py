import unittest
import subprocess
import sys
from datetime import datetime

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import Base
from app.routers import calendar, training, users
from app.security import Principal
from app.services.calendar_schedule import recurrence_starts


class TrainingCalendarTest(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        @event.listens_for(self.engine, "connect")
        def foreign_keys(connection, _record):
            connection.execute("PRAGMA foreign_keys=ON")
        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine)
        user = models.User(username="Training", password="!")
        other = models.User(username="Other", password="!")
        self.db.add_all([user, other])
        self.db.commit()
        self.user_id, self.other_id = user.id, other.id
        self.plan = training.create_training_plan(schemas.TrainingPlanCreate(
            name="Ganzkoerper", user_id=user.id,
            exercises=[schemas.TrainingExerciseCreate(name="Kniebeuge")],
        ), self.db)
        self.entry = calendar.create_event(schemas.CalendarEventCreate(
            title="Training", start_at=self.at(9), end_at=self.at(9, 19),
            recurrence_frequency="cycle", cycle_training_days=2, cycle_rest_days=1,
            training_plan_id=self.plan.id, user_id=user.id,
        ), self.db)

    @staticmethod
    def at(day, hour=18):
        return datetime(2026, 11, day, hour)

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def days(self):
        return [value.day for value in recurrence_starts(self.entry, self.at(20))]

    def skip(self, day):
        return calendar.skip_training_occurrence(self.entry.id,
            schemas.CalendarEventExclusionRequest(occurrence_start_at=self.at(day)), self.db)

    def advance(self, day):
        return calendar.advance_training_occurrence(self.entry.id,
            schemas.CalendarEventExclusionRequest(occurrence_start_at=self.at(day)), self.db)

    def log(self, day, **overrides):
        values = dict(plan_id=self.plan.id, user_id=self.user_id, trained_at=self.at(day),
            calendar_event_id=self.entry.id, calendar_occurrence_start_at=self.at(day),
            sets=[schemas.TrainingSessionSetCreate(exercise_id=self.plan.exercises[0].id, weight_kg=60, reps=10)])
        values.update(overrides)
        return training.create_training_session(schemas.TrainingSessionCreate(**values), self.db)

    def create_plan(self, name, user_id=None):
        return training.create_training_plan(schemas.TrainingPlanCreate(
            name=name,
            user_id=self.user_id if user_id is None else user_id,
            exercises=[schemas.TrainingExerciseCreate(name=f"Übung {name}")],
        ), self.db)

    def set_rotation(self, *plans):
        return calendar.update_event(self.entry.id, schemas.CalendarEventUpdate(
            training_plan_ids=[plan.id for plan in plans],
        ), self.db)

    def log_with_plan(self, day, plan):
        return self.log(day, plan_id=plan.id, sets=[
            schemas.TrainingSessionSetCreate(exercise_id=plan.exercises[0].id, weight_kg=60, reps=10),
        ])

    def test_cycle_and_repeated_pause_preserve_training_sequence(self):
        self.assertEqual(self.days(), [9, 10, 12, 13, 15, 16, 18, 19])
        self.skip(10)
        self.assertEqual(self.days(), [9, 11, 13, 14, 16, 17, 19, 20])
        self.skip(11)
        self.assertEqual(self.days(), [9, 12, 14, 15, 17, 18, 20])
        self.assertEqual(schemas.CalendarEventRead.model_validate(self.entry).training_plan.id, self.plan.id)

    def test_advance_then_pause_swaps_the_rest_day_and_keeps_plan_order(self):
        second = self.create_plan("Oberkörper")
        third = self.create_plan("Unterkörper")
        self.set_rotation(self.plan, second, third)
        original_log = self.log(9)

        self.advance(12)
        self.assertEqual(self.days(), [9, 10, 11, 12, 14, 15, 17, 18, 20])
        self.skip(12)
        self.assertEqual(self.days(), [9, 10, 11, 13, 15, 16, 18, 19])
        shifts = schemas.CalendarEventRead.model_validate(self.entry).shifts
        self.assertEqual([(row.direction, row.days) for row in shifts], [("advance", 1), ("delay", 1)])
        self.assertEqual(original_log.calendar_occurrence_start_at, self.at(9))
        with self.assertRaises(HTTPException):
            calendar.undo_training_skip(self.entry.id, shifts[0].id, self.db)
        calendar.undo_training_skip(self.entry.id, shifts[1].id, self.db)
        self.assertEqual(self.days(), [9, 10, 11, 12, 14, 15, 17, 18, 20])
        calendar.undo_training_skip(self.entry.id, shifts[0].id, self.db)
        self.assertEqual(self.days(), [9, 10, 12, 13, 15, 16, 18, 19])

        self.advance(12)
        self.skip(12)
        self.assertEqual(self.log_with_plan(11, third).plan_id, third.id)
        self.assertEqual(self.log(13).plan_id, self.plan.id)

    def test_advance_requires_a_free_slot_even_if_the_preceding_slot_is_excluded(self):
        for day in (10, 11):
            with self.assertRaises(HTTPException):
                self.advance(day)
        calendar.exclude_event_occurrence(self.entry.id,
            schemas.CalendarEventExclusionRequest(occurrence_start_at=self.at(9)), self.db)
        with self.assertRaises(HTTPException) as conflict:
            self.advance(10)
        self.assertEqual(conflict.exception.status_code, 409)

        # A previous series edit can leave an exclusion on a now-empty day.
        self.db.add(models.CalendarEventExclusion(event_id=self.entry.id, occurrence_start_at=self.at(11)))
        self.db.commit()
        with self.assertRaises(HTTPException) as stale_exclusion:
            self.advance(12)
        self.assertEqual(stale_exclusion.exception.status_code, 409)
        self.assertEqual(self.entry.shifts, [])

    def test_first_occurrence_can_advance_and_adjacent_exclusions_move_and_undo(self):
        for day in (12, 13):
            calendar.exclude_event_occurrence(self.entry.id,
                schemas.CalendarEventExclusionRequest(occurrence_start_at=self.at(day)), self.db)
        self.advance(9)
        self.assertEqual(self.days(), [8, 9, 11, 12, 14, 15, 17, 18, 20])
        self.assertEqual([item.occurrence_start_at for item in self.entry.exclusions], [self.at(11), self.at(12)])
        calendar.undo_training_skip(self.entry.id, self.entry.shifts[-1].id, self.db)
        self.assertEqual(self.days(), [9, 10, 12, 13, 15, 16, 18, 19])
        self.assertEqual([item.occurrence_start_at for item in self.entry.exclusions], [self.at(12), self.at(13)])

    def test_completed_trainings_block_advancing_and_undo_at_the_destination(self):
        self.advance(12)
        self.log(11)
        with self.assertRaises(HTTPException) as blocked_undo:
            calendar.undo_training_skip(self.entry.id, self.entry.shifts[-1].id, self.db)
        self.assertEqual(blocked_undo.exception.status_code, 409)
        self.log(14)
        with self.assertRaises(HTTPException) as blocked_advance:
            self.advance(14)
        self.assertEqual(blocked_advance.exception.status_code, 409)
        self.assertEqual(len(self.entry.shifts), 1)

    def test_truncating_a_shifted_rhythm_preserves_logs_and_prevents_reopening(self):
        self.advance(12)
        logged = self.log(9)
        with self.assertRaises(HTTPException) as protected:
            calendar.truncate_event_series(self.entry.id,
                schemas.CalendarEventTruncateRequest(cutoff=self.at(9)), self.db)
        self.assertEqual(protected.exception.status_code, 409)
        self.assertIsNone(self.entry.occurrences_deleted_from)

        cutoff = schemas.CalendarEventTruncateRequest(cutoff=self.at(12))
        self.db.info["principal"] = Principal(self.other_id, False)
        with self.assertRaises(HTTPException) as foreign:
            calendar.truncate_event_series(self.entry.id, cutoff, self.db)
        self.assertEqual(foreign.exception.status_code, 404)
        self.assertIsNone(self.entry.occurrences_deleted_from)
        self.db.info.clear()
        calendar.truncate_event_series(self.entry.id, cutoff, self.db)
        self.assertEqual(self.days(), [9, 10, 11])
        self.assertEqual(logged.calendar_event_id, self.entry.id)
        self.assertEqual(logged.calendar_occurrence_start_at, self.at(9))
        for operation in (
            lambda: self.log(12),
            lambda: self.skip(10),
            lambda: self.advance(10),
            lambda: calendar.undo_training_skip(self.entry.id, self.entry.shifts[-1].id, self.db),
        ):
            with self.assertRaises(HTTPException):
                operation()
        self.assertEqual(self.days(), [9, 10, 11])

    def test_skip_before_an_existing_future_pause_and_reverse_undo(self):
        self.skip(15)
        self.skip(10)
        self.assertEqual(self.days(), [9, 11, 13, 14, 17, 18, 20])
        with self.assertRaises(HTTPException):
            calendar.undo_training_skip(self.entry.id, self.entry.shifts[0].id, self.db)
        calendar.undo_training_skip(self.entry.id, self.entry.shifts[-1].id, self.db)
        self.assertEqual(self.days(), [9, 10, 12, 13, 16, 17, 19, 20])
        calendar.undo_training_skip(self.entry.id, self.entry.shifts[-1].id, self.db)
        self.assertEqual(self.days(), [9, 10, 12, 13, 15, 16, 18, 19])

    def test_skip_rejects_rest_day_and_already_shifted_date(self):
        for day in (8, 11):
            with self.assertRaises(HTTPException):
                self.skip(day)
        self.skip(10)
        with self.assertRaises(HTTPException):
            self.skip(10)
        self.assertEqual(len(self.entry.shifts), 1)

    def test_exclusions_move_with_pause_and_undo(self):
        calendar.exclude_event_occurrence(self.entry.id,
            schemas.CalendarEventExclusionRequest(occurrence_start_at=self.at(13)), self.db)
        self.skip(10)
        self.assertEqual(self.entry.exclusions[0].occurrence_start_at, self.at(14))
        calendar.undo_training_skip(self.entry.id, self.entry.shifts[-1].id, self.db)
        self.assertEqual(self.entry.exclusions[0].occurrence_start_at, self.at(13))

    def test_adjacent_exclusions_do_not_collide_during_skip_or_undo(self):
        for day in (12, 13):
            calendar.exclude_event_occurrence(self.entry.id,
                schemas.CalendarEventExclusionRequest(occurrence_start_at=self.at(day)), self.db)
        self.skip(10)
        self.assertEqual([item.occurrence_start_at for item in self.entry.exclusions], [self.at(13), self.at(14)])
        calendar.undo_training_skip(self.entry.id, self.entry.shifts[-1].id, self.db)
        self.assertEqual([item.occurrence_start_at for item in self.entry.exclusions], [self.at(12), self.at(13)])

    def test_linked_log_blocks_duplicate_skip_undo_and_exclusion(self):
        self.skip(10)
        logged = self.log(11)
        self.assertEqual(schemas.TrainingSessionRead.model_validate(logged).calendar_event_id, self.entry.id)
        with self.assertRaises(HTTPException) as duplicate:
            self.log(11)
        self.assertEqual(duplicate.exception.status_code, 409)
        for operation in (
            lambda: self.skip(11),
            lambda: self.skip(9),
            lambda: calendar.undo_training_skip(self.entry.id, self.entry.shifts[-1].id, self.db),
            lambda: calendar.exclude_event_occurrence(self.entry.id,
                schemas.CalendarEventExclusionRequest(occurrence_start_at=self.at(11)), self.db),
        ):
            with self.assertRaises(HTTPException):
                operation()
        self.skip(13)  # A pause after the logged training remains possible.

    def test_linked_log_validates_plan_profile_and_real_occurrence(self):
        for overrides in (
            {"user_id": self.other_id},
            {"calendar_occurrence_start_at": self.at(11)},
            {"calendar_occurrence_start_at": None},
        ):
            with self.assertRaises(HTTPException):
                self.log(9, **overrides)
        other_plan = training.create_training_plan(schemas.TrainingPlanCreate(name="Other", user_id=self.user_id), self.db)
        with self.assertRaises(HTTPException):
            self.log(9, plan_id=other_plan.id)
        self.assertEqual(self.db.query(models.TrainingSession).count(), 0)

    def test_session_update_preserves_link_and_invalid_update_leaves_original(self):
        logged = self.log(9)
        training.update_training_session(logged.id, schemas.TrainingSessionUpdate(notes="Gut"), self.db)
        self.assertEqual(logged.calendar_event_id, self.entry.id)
        with self.assertRaises(HTTPException):
            training.update_training_session(logged.id, schemas.TrainingSessionUpdate(user_id=self.other_id), self.db)
        self.assertEqual(logged.user_id, self.user_id)
        training.update_training_session(logged.id, schemas.TrainingSessionUpdate(calendar_event_id=None), self.db)
        self.assertIsNone(logged.calendar_event_id)
        self.assertIsNone(logged.calendar_occurrence_start_at)

    def test_alternative_is_saved_for_one_session_and_shown_in_exercise_results(self):
        exercise = self.plan.exercises[0]
        definition = training.create_training_exercise_definition(
            schemas.TrainingExerciseDefinitionCreate(name="Beinpresse", user_id=self.user_id), db=self.db,
        )
        sets = [
            schemas.TrainingSessionSetCreate(
                exercise_id=exercise.id,
                alternative_exercise_name="  Beinpresse  ",
                set_index=index,
                weight_kg=72.5,
                reps=8,
            )
            for index in (1, 2)
        ]
        substituted = self.log(9, sets=sets)
        original = self.log(10)
        sessions = training.list_training_sessions(
            user_id=self.user_id, plan_id=self.plan.id, skip=0, limit=500, db=self.db,
        )
        self.assertEqual([session.id for session in sessions], [original.id, substituted.id])
        self.assertEqual(self.plan.exercises[0].name, "Kniebeuge")
        self.assertIsNone(schemas.TrainingSessionRead.model_validate(sessions[0]).sets[0].alternative_exercise_name)
        self.assertEqual(
            [row.alternative_exercise_name for row in schemas.TrainingSessionRead.model_validate(sessions[1]).sets],
            ["Beinpresse", "Beinpresse"],
        )
        self.assertEqual([row.alternative_exercise_definition_id for row in substituted.sets], [definition.id] * 2)
        results = training.list_training_exercise_results(
            exercise.id, sort="date-desc", user_id=self.user_id, limit=500, db=self.db,
        )
        self.assertEqual(
            [(row["exercise_name"], row["alternative_exercise_name"], row["weight_kg"]) for row in results],
            [("Kniebeuge", None, 60), ("Kniebeuge", "Beinpresse", 72.5), ("Kniebeuge", "Beinpresse", 72.5)],
        )

    def test_alternative_must_match_across_sets_and_invalid_update_keeps_original(self):
        exercise_id = self.plan.exercises[0].id
        training.create_training_exercise_definition(
            schemas.TrainingExerciseDefinitionCreate(name="Beinpresse", user_id=self.user_id), db=self.db,
        )
        alternative = schemas.TrainingSessionSetCreate(
            exercise_id=exercise_id, alternative_exercise_name="Beinpresse", reps=8,
        )
        regular = schemas.TrainingSessionSetCreate(
            exercise_id=exercise_id, alternative_exercise_name="  ", set_index=2, reps=8,
        )
        self.assertIsNone(regular.alternative_exercise_name)
        with self.assertRaises(ValidationError):
            schemas.TrainingSessionSetCreate(exercise_id=exercise_id, alternative_exercise_name="a" * 201, reps=8)
        with self.assertRaises(HTTPException) as create_error:
            self.log(9, sets=[alternative, regular])
        self.assertEqual(create_error.exception.status_code, 422)
        logged = self.log(9, sets=[alternative])
        with self.assertRaises(HTTPException) as update_error:
            training.update_training_session(
                logged.id, schemas.TrainingSessionUpdate(notes="Unerwartet", sets=[alternative, regular]), self.db,
            )
        self.assertEqual(update_error.exception.status_code, 422)
        self.assertIsNone(logged.notes)
        self.assertEqual([row.alternative_exercise_name for row in logged.sets], ["Beinpresse"])
        updated = training.update_training_session(
            logged.id, schemas.TrainingSessionUpdate(sets=[regular]), self.db,
        )
        self.assertIsNone(updated.sets[0].alternative_exercise_name)
        self.assertEqual(updated.calendar_event_id, self.entry.id)

    def test_schedule_edits_blocked_after_pauses_but_title_edit_allowed(self):
        self.skip(10)
        with self.assertRaises(HTTPException):
            calendar.update_event(self.entry.id, schemas.CalendarEventUpdate(cycle_rest_days=2), self.db)
        calendar.update_event(self.entry.id, schemas.CalendarEventUpdate(title="Neuer Titel"), self.db)
        self.assertEqual(self.entry.title, "Neuer Titel")

    def test_partial_date_update_validates_merged_event(self):
        with self.assertRaises(HTTPException):
            calendar.update_event(self.entry.id, schemas.CalendarEventUpdate(start_at=self.at(10)), self.db)
        self.assertEqual(self.entry.start_at, self.at(9))

    def test_series_end_applies_after_shifting(self):
        calendar.update_event(self.entry.id, schemas.CalendarEventUpdate(recurrence_until=self.at(13)), self.db)
        self.skip(10)
        self.assertEqual(self.days(), [9, 11, 13])

    def test_other_profile_cannot_pause_or_link_foreign_training_plan(self):
        self.db.info["principal"] = Principal(self.other_id, False)
        with self.assertRaises(HTTPException):
            self.skip(10)
        self.db.info.clear()
        with self.assertRaises(HTTPException):
            calendar.create_event(schemas.CalendarEventCreate(title="Falsch", start_at=self.at(9),
                training_plan_id=self.plan.id, user_id=self.other_id), self.db)

    def test_deleting_calendar_preserves_logged_training(self):
        logged = self.log(9)
        calendar.delete_event(self.entry.id, self.db)
        self.db.refresh(logged)
        self.assertIsNone(logged.calendar_event_id)
        self.assertIsNone(logged.calendar_occurrence_start_at)
        self.assertEqual(len(logged.sets), 1)

    def test_deleting_plan_unlinks_calendar(self):
        training.delete_training_plan(self.plan.id, self.db)
        self.db.refresh(self.entry)
        self.assertIsNone(self.entry.training_plan_id)

    def test_ordered_rotation_and_legacy_primary_are_preserved_in_api(self):
        second = self.create_plan("Oberkörper")
        rotation = [self.plan.id, second.id, self.plan.id]
        entry = calendar.create_event(schemas.CalendarEventCreate(
            title="Neue Rotation", start_at=self.at(9), recurrence_frequency="weekly",
            training_plan_ids=rotation, training_plan_id=second.id, user_id=self.user_id,
        ), self.db)
        data = schemas.CalendarEventRead.model_validate(entry)
        self.assertEqual(data.training_plan_ids, rotation)
        self.assertEqual([plan.id for plan in data.training_plans], rotation)
        self.assertEqual(data.training_plan_id, self.plan.id)
        self.assertEqual(data.training_plan.id, self.plan.id)

        calendar.update_event(entry.id, schemas.CalendarEventUpdate(
            title="Alter Client", training_plan_id=self.plan.id,
        ), self.db)
        self.assertEqual(entry.training_plan_ids, rotation)
        calendar.update_event(entry.id, schemas.CalendarEventUpdate(
            training_plan_id=second.id,
        ), self.db)
        self.assertEqual(entry.training_plan_ids, [second.id])
        self.assertEqual(entry.training_plan_links, [])
        calendar.update_event(entry.id, schemas.CalendarEventUpdate(
            training_plan_ids=[], training_plan_id=second.id,
        ), self.db)
        self.assertEqual(entry.training_plan_ids, [])
        self.assertIsNone(entry.training_plan_id)

    def test_rotation_crosses_rest_day_and_preserves_excluded_and_shifted_slots(self):
        second = self.create_plan("Oberkörper")
        third = self.create_plan("Unterkörper")
        self.set_rotation(self.plan, second, third)
        calendar.exclude_event_occurrence(self.entry.id, schemas.CalendarEventExclusionRequest(
            occurrence_start_at=self.at(9),
        ), self.db)
        self.skip(10)
        for day, wrong_plan in ((9, self.plan), (11, self.plan), (13, self.plan), (14, second)):
            with self.assertRaises(HTTPException):
                self.log_with_plan(day, wrong_plan)
        self.assertEqual(self.log_with_plan(11, second).plan_id, second.id)
        self.assertEqual(self.log_with_plan(13, third).plan_id, third.id)
        self.assertEqual(self.log_with_plan(14, self.plan).plan_id, self.plan.id)

    def test_edit_keeps_logged_slot_and_can_change_its_neighbors(self):
        second = self.create_plan("Oberkörper")
        third = self.create_plan("Unterkörper")
        self.set_rotation(self.plan, second, third)
        self.skip(10)
        logged = self.log_with_plan(11, second)

        self.set_rotation(third, second, self.plan)
        self.assertEqual(self.entry.training_plan_id, third.id)
        self.assertEqual(logged.plan_id, second.id)
        with self.assertRaises(HTTPException) as conflict:
            self.set_rotation(third, self.plan, second)
        self.assertEqual(conflict.exception.status_code, 409)
        self.assertEqual(self.entry.training_plan_ids, [third.id, second.id, self.plan.id])
        self.assertEqual(self.log_with_plan(13, self.plan).plan_id, self.plan.id)

    def test_rotation_rejects_mixed_profiles_and_foreign_unlink(self):
        foreign = self.create_plan("Anderes Profil", user_id=self.other_id)
        with self.assertRaises(HTTPException):
            self.set_rotation(self.plan, foreign)
        second = self.create_plan("Oberkörper")
        self.set_rotation(self.plan, second)
        self.db.info["principal"] = Principal(self.other_id, False)
        with self.assertRaises(HTTPException):
            self.set_rotation()
        self.db.info.clear()
        self.assertEqual(self.entry.training_plan_ids, [self.plan.id, second.id])

    def test_rotation_blocks_plan_delete_but_allows_deleting_owning_profile(self):
        second = self.create_plan("Oberkörper")
        self.set_rotation(self.plan, second)
        for plan in (self.plan, second):
            with self.assertRaises(HTTPException) as conflict:
                training.delete_training_plan(plan.id, self.db)
            self.assertEqual(conflict.exception.status_code, 409)
        users.delete_user(self.user_id, self.db)
        self.assertEqual(self.db.query(models.CalendarEventTrainingPlan).count(), 0)
        self.assertEqual(self.db.query(models.CalendarEvent).count(), 0)
        self.assertEqual(self.db.query(models.TrainingPlan).count(), 0)


class TrainingCalendarMigrationTest(unittest.TestCase):
    def test_startup_migrates_existing_database_and_is_repeatable(self):
        script = '''
from sqlalchemy import create_engine, inspect, text
from app import database
database.engine = create_engine("sqlite://")
database.SessionLocal.configure(bind=database.engine)
with database.engine.begin() as connection:
    connection.exec_driver_sql("""CREATE TABLE calendar_events (
        id INTEGER PRIMARY KEY, title VARCHAR(200) NOT NULL, description TEXT,
        start_at DATETIME NOT NULL, end_at DATETIME, location VARCHAR(255),
        entry_type VARCHAR(32) NOT NULL DEFAULT 'event', all_day BOOLEAN NOT NULL DEFAULT 0,
        is_completed BOOLEAN NOT NULL DEFAULT 0, recurrence_frequency VARCHAR(32) NOT NULL DEFAULT 'none',
        recurrence_interval INTEGER NOT NULL DEFAULT 1, recurrence_until DATETIME, user_id INTEGER,
        group_id INTEGER, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL)""")
    connection.exec_driver_sql("""INSERT INTO calendar_events
        (title,start_at,created_at,updated_at) VALUES ('Alt','2026-11-09 18:00:00',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)""")
    connection.exec_driver_sql("""CREATE TABLE calendar_event_shifts (
        id INTEGER PRIMARY KEY, event_id INTEGER NOT NULL REFERENCES calendar_events(id),
        occurrence_start_at DATETIME NOT NULL, days INTEGER NOT NULL CHECK (days >= 1))""")
    connection.exec_driver_sql("""INSERT INTO calendar_event_shifts
        VALUES (1,1,'2026-11-10 18:00:00',1)""")
    connection.exec_driver_sql("""CREATE TABLE training_sessions (
        id INTEGER PRIMARY KEY, trained_at DATETIME NOT NULL, notes TEXT,
        user_id INTEGER, plan_id INTEGER NOT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL)""")
    connection.exec_driver_sql("""CREATE TABLE training_session_sets (
        id INTEGER PRIMARY KEY, session_id INTEGER NOT NULL, exercise_id INTEGER NOT NULL,
        set_index INTEGER NOT NULL, weight_kg FLOAT NOT NULL, reps INTEGER NOT NULL, notes TEXT,
        created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL)""")
    connection.exec_driver_sql("""INSERT INTO training_session_sets
        VALUES (1,1,1,1,40,9,NULL,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)""")
from app.main import migrate_sqlite_calendar_schema, migrate_sqlite_training_schema
from app import models, schemas
migrate_sqlite_calendar_schema()
migrate_sqlite_training_schema()
with database.SessionLocal() as db:
    entry = db.query(models.CalendarEvent).one()
    assert (entry.title, entry.cycle_training_days, entry.cycle_rest_days, entry.training_plan_id) == ('Alt',2,1,None)
    assert entry.occurrences_deleted_from is None
    shift, = schemas.CalendarEventRead.model_validate(entry).shifts
    assert (shift.id, shift.days, shift.direction) == (1,1,'delay')
    set_row = db.query(models.TrainingSessionSet).one()
    assert (set_row.weight_kg, set_row.reps, set_row.alternative_exercise_name) == (40,9,None)
inspector = inspect(database.engine)
assert 'calendar_event_shifts' in inspector.get_table_names()
assert 'calendar_event_training_plans' in inspector.get_table_names()
columns = {item['name'] for item in inspector.get_columns('training_sessions')}
assert {'calendar_event_id','calendar_occurrence_start_at'} <= columns
assert any(item['name'] == 'uq_training_calendar_occurrence' for item in inspector.get_indexes('training_sessions'))
'''
        result = subprocess.run([sys.executable, "-c", script], capture_output=True, text=True, timeout=30)
        self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == "__main__":
    unittest.main()
