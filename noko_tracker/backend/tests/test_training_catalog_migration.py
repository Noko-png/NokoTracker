import sqlite3
import unittest
from contextlib import closing

from app.services.training_catalog import migrate_training_exercise_catalog


class TrainingCatalogMigrationTest(unittest.TestCase):
    def test_existing_slots_keep_their_ids_and_sets_and_share_names_by_profile(self):
        with closing(sqlite3.connect(":memory:")) as connection:
            connection.executescript("""
                PRAGMA foreign_keys = ON;
                CREATE TABLE training_plans (id INTEGER PRIMARY KEY, user_id INTEGER);
                CREATE TABLE training_exercise_definitions (
                    id INTEGER PRIMARY KEY, name TEXT NOT NULL, user_id INTEGER,
                    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
                );
                CREATE TABLE training_exercises (
                    id INTEGER PRIMARY KEY, plan_id INTEGER NOT NULL REFERENCES training_plans(id),
                    name TEXT NOT NULL, notes TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
                );
                CREATE TABLE training_session_sets (
                    id INTEGER PRIMARY KEY, exercise_id INTEGER NOT NULL REFERENCES training_exercises(id),
                    alternative_exercise_name TEXT, weight_kg REAL, reps INTEGER
                );
                INSERT INTO training_plans VALUES (11, 1), (12, 1), (13, 2), (14, NULL);
                INSERT INTO training_exercises VALUES
                    (21, 11, 'Kniebeuge', 'Schwer', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
                    (22, 12, ' knieBeuge ', 'Leicht', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
                    (23, 13, 'Kniebeuge', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
                    (24, 14, 'Kniebeuge', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
                INSERT INTO training_session_sets VALUES (31, 21, 'Beinpresse', 50, 8);
            """)

            migrate_training_exercise_catalog(connection)
            migrate_training_exercise_catalog(connection)

            self.assertEqual(connection.execute("""
                SELECT name, user_id FROM training_exercise_definitions ORDER BY id
            """).fetchall(), [("Kniebeuge", 1), ("Kniebeuge", 2), ("Kniebeuge", None)])
            self.assertEqual(connection.execute("""
                SELECT id, exercise_definition_id, notes, archived FROM training_exercises ORDER BY id
            """).fetchall(), [(21, 1, "Schwer", 0), (22, 1, "Leicht", 0), (23, 2, None, 0), (24, 3, None, 0)])
            self.assertEqual(connection.execute("SELECT * FROM training_session_sets").fetchall(), [
                (31, 21, "Beinpresse", 50, 8),
            ])
            self.assertEqual(connection.execute("PRAGMA foreign_key_check").fetchall(), [])
            with self.assertRaises(sqlite3.IntegrityError):
                connection.execute("DELETE FROM training_exercise_definitions WHERE id=1")


if __name__ == "__main__":
    unittest.main()
