import unittest

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import Base
from app.routers import training, users
from app.security import Principal


class TrainingCatalogTest(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        with self.engine.begin() as connection:
            connection.exec_driver_sql("PRAGMA foreign_keys=ON")
            Base.metadata.create_all(connection)
        self.db = Session(self.engine)
        self.addCleanup(self.engine.dispose)
        self.addCleanup(self.db.close)
        self.db.add_all([models.User(id=1, username="Profil A"), models.User(id=2, username="Profil B")])
        self.db.commit()

    def add_definition(self, name, user_id=1):
        return training.create_training_exercise_definition(
            schemas.TrainingExerciseDefinitionCreate(name=name, notes="Katalognotiz", user_id=user_id),
            db=self.db,
        )

    def add_plan(self, name, user_id=1, exercises=()):
        return training.create_training_plan(
            schemas.TrainingPlanCreate(name=name, user_id=user_id, exercises=exercises),
            db=self.db,
        )

    def attach(self, plan_id, definition_id):
        return training.create_training_exercise(
            plan_id, schemas.TrainingExerciseCreate(exercise_definition_id=definition_id, notes="Planvorgabe"),
            db=self.db,
        )

    def log(self, plan_id, slot_id):
        return training.create_training_session(
            schemas.TrainingSessionCreate(plan_id=plan_id, user_id=1, sets=[{"exercise_id": slot_id, "reps": 5}]),
            db=self.db,
        )

    def test_plans_reference_one_master_exercise_and_use_its_current_name(self):
        definition = self.add_definition("  Kniebeuge  ")
        first = self.add_plan("Plan A")
        second = self.add_plan("Plan B", exercises=[{"exercise_definition_id": definition.id}])
        slot = self.attach(first.id, definition.id)
        session_id = self.log(first.id, slot.id).id

        renamed = training.update_training_exercise_definition(
            definition.id, schemas.TrainingExerciseDefinitionUpdate(name="Frontkniebeuge"), db=self.db
        )
        self.assertEqual(renamed.name, "Frontkniebeuge")
        self.assertEqual(second.exercises[0].exercise_definition_id, renamed.id)
        training_plan = schemas.TrainingPlanRead.model_validate(first)
        self.assertEqual(training_plan.exercises[0].name, "Frontkniebeuge")
        self.assertEqual(training_plan.exercises[0].notes, "Planvorgabe")
        self.assertEqual(training_plan.exercises[0].exercise_definition.notes, "Katalognotiz")
        results = training.list_training_exercise_results(slot.id, sort="date-desc", limit=20, db=self.db)
        self.assertEqual([(result["session_id"], result["exercise_name"]) for result in results], [
            (session_id, "Frontkniebeuge"),
        ])

    def test_legacy_plan_exercises_reuse_matching_catalog_entries_per_profile(self):
        definition = self.add_definition("Kniebeuge")
        plan = self.add_plan("Altplan", exercises=[{"name": "  KNIEBEUGE ", "notes": "Plannotiz"}])
        other_plan = self.add_plan("Anderes Profil", user_id=2, exercises=[{"name": "Kniebeuge"}])
        self.assertEqual(plan.exercises[0].exercise_definition_id, definition.id)
        self.assertEqual(plan.exercises[0].notes, "Plannotiz")
        self.assertNotEqual(other_plan.exercises[0].exercise_definition_id, definition.id)
        with self.assertRaises(HTTPException) as duplicate:
            self.add_definition("kniebeuge")
        self.assertEqual(duplicate.exception.status_code, 409)

    def test_removing_logged_plan_slot_preserves_history_and_blocks_new_sets(self):
        definition = self.add_definition("Kniebeuge")
        plan = self.add_plan("Plan")
        slot = self.attach(plan.id, definition.id)
        plan_id, slot_id, definition_id = plan.id, slot.id, definition.id
        logged = self.log(plan_id, slot_id)
        logged_id = logged.id
        training.delete_training_exercise(slot_id, db=self.db)

        self.assertEqual(schemas.TrainingPlanRead.model_validate(plan).exercises, [])
        self.assertTrue(schemas.TrainingSessionRead.model_validate(logged).sets[0].exercise.archived)
        with self.assertRaises(HTTPException) as still_referenced:
            training.delete_training_exercise_definition(definition_id, db=self.db)
        self.assertEqual(still_referenced.exception.status_code, 409)
        with self.assertRaises(HTTPException) as invalid:
            self.log(plan_id, slot_id)
        self.assertEqual(invalid.exception.status_code, 422)

        corrected = training.update_training_session(
            logged_id, schemas.TrainingSessionUpdate(sets=[{"exercise_id": slot_id, "reps": 6}]), db=self.db,
        )
        self.assertEqual(corrected.sets[0].reps, 6)

    def test_removing_unused_slot_leaves_definition_available_for_deletion(self):
        definition = self.add_definition("Kniebeuge")
        plan = self.add_plan("Plan")
        slot = self.attach(plan.id, definition.id)
        training.delete_training_exercise(slot.id, db=self.db)
        self.assertEqual(training.delete_training_exercise_definition(definition.id, db=self.db).status_code, 204)

    def test_catalog_definitions_cannot_be_read_or_linked_across_profiles(self):
        own_definition = self.add_definition("Kniebeuge")
        foreign_definition = self.add_definition("Rudern", user_id=2)
        own_plan = self.add_plan("Plan A")
        own_id, foreign_id, plan_id = own_definition.id, foreign_definition.id, own_plan.id
        with self.assertRaises(HTTPException) as invalid:
            self.attach(plan_id, foreign_id)
        self.assertEqual(invalid.exception.status_code, 422)

        self.db.expire_all()
        self.db.info["principal"] = Principal(user_id=1, is_admin=False)
        definitions = training.list_training_exercise_definitions(skip=0, limit=500, db=self.db)
        self.assertEqual([definition.id for definition in definitions], [own_id])
        with self.assertRaises(HTTPException) as hidden:
            training.delete_training_exercise_definition(foreign_id, db=self.db)
        self.assertEqual(hidden.exception.status_code, 404)
        with self.assertRaises(HTTPException) as inaccessible:
            self.attach(plan_id, foreign_id)
        self.assertEqual(inaccessible.exception.status_code, 404)
        self.assertEqual(self.attach(plan_id, own_id).exercise_definition_id, own_id)

    def test_deleting_profile_also_cleans_up_its_catalog_and_logged_slots(self):
        definition = self.add_definition("Kniebeuge")
        other_definition = self.add_definition("Rudern", user_id=2)
        other_id = other_definition.id
        plan = self.add_plan("Plan")
        slot = self.attach(plan.id, definition.id)
        self.log(plan.id, slot.id)
        training.delete_training_exercise(slot.id, db=self.db)

        self.assertEqual(users.delete_user(1, db=self.db).status_code, 204)
        self.assertEqual(self.db.query(models.TrainingPlan).count(), 0)
        self.assertEqual(self.db.query(models.TrainingExercise).count(), 0)
        self.assertEqual(self.db.query(models.TrainingSessionSet).count(), 0)
        self.assertEqual([row.id for row in self.db.query(models.TrainingExerciseDefinition)], [other_id])


if __name__ == "__main__":
    unittest.main()
