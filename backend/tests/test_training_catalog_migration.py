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
                CREATE TABLE training_sessions (
                    id INTEGER PRIMARY KEY, plan_id INTEGER NOT NULL REFERENCES training_plans(id), user_id INTEGER
                );
                CREATE TABLE training_session_sets (
                    id INTEGER PRIMARY KEY, session_id INTEGER NOT NULL REFERENCES training_sessions(id),
                    exercise_id INTEGER NOT NULL REFERENCES training_exercises(id),
                    alternative_exercise_name TEXT, weight_kg REAL, reps INTEGER
                );
                INSERT INTO training_exercise_definitions VALUES
                    (1, 'Beinpresse', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
                    (2, 'Beinpresse', 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
                    (3, 'Rudern mit Band', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
                    (4, 'rudern mit band', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
                INSERT INTO training_plans VALUES (11, 1), (12, 1), (13, 2), (14, NULL);
                INSERT INTO training_exercises VALUES
                    (21, 11, 'Kniebeuge', 'Schwer', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
                    (22, 12, ' knieBeuge ', 'Leicht', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
                    (23, 13, 'Kniebeuge', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
                    (24, 14, 'Kniebeuge', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
                INSERT INTO training_sessions VALUES
                    (101, 11, 1), (102, 12, 1), (103, 13, 2), (104, 14, NULL), (105, 11, 1), (106, 11, 1);
                INSERT INTO training_session_sets VALUES
                    (31, 101, 21, 'BEINPRESSE', 50, 8),
                    (32, 102, 22, 'Rudern mit Band', 20, 10),
                    (33, 103, 23, 'Beinpresse', 100, 8),
                    (34, 104, 24, 'Beinpresse', 100, 8),
                    (35, 105, 21, 'Unbekannte Übung', 5, 10),
                    (36, 106, 21, 'Kniebeuge', 20, 8);
            """)

            migrate_training_exercise_catalog(connection)
            self.assertEqual(connection.execute("SELECT DISTINCT default_set_count FROM training_exercises").fetchall(), [(3,)])
            connection.execute("UPDATE training_exercises SET default_set_count=5 WHERE id=21")
            migrate_training_exercise_catalog(connection)
            self.assertEqual(connection.execute("SELECT default_set_count FROM training_exercises WHERE id=21").fetchone(), (5,))

            self.assertEqual(connection.execute("""
                SELECT name, user_id FROM training_exercise_definitions ORDER BY id
            """).fetchall(), [
                ("Beinpresse", 1), ("Beinpresse", 2), ("Rudern mit Band", 1), ("rudern mit band", 1),
                ("Kniebeuge", 1), ("Kniebeuge", 2), ("Kniebeuge", None),
            ])
            self.assertEqual(connection.execute("""
                SELECT id, exercise_definition_id, notes, archived FROM training_exercises ORDER BY id
            """).fetchall(), [(21, 5, "Schwer", 0), (22, 5, "Leicht", 0), (23, 6, None, 0), (24, 7, None, 0)])
            self.assertEqual(connection.execute("""
                SELECT id, session_id, exercise_id, alternative_exercise_name, weight_kg, reps,
                       alternative_exercise_definition_id
                FROM training_session_sets ORDER BY id
            """).fetchall(), [
                (31, 101, 21, "BEINPRESSE", 50, 8, 1),
                (32, 102, 22, "Rudern mit Band", 20, 10, None),
                (33, 103, 23, "Beinpresse", 100, 8, 2),
                (34, 104, 24, "Beinpresse", 100, 8, None),
                (35, 105, 21, "Unbekannte Übung", 5, 10, None),
                (36, 106, 21, "Kniebeuge", 20, 8, None),
            ])
            self.assertEqual(connection.execute("PRAGMA foreign_key_check").fetchall(), [])
            with self.assertRaises(sqlite3.IntegrityError):
                connection.execute("DELETE FROM training_exercise_definitions WHERE id=1")
            with self.assertRaises(sqlite3.IntegrityError):
                connection.execute("DELETE FROM training_exercise_definitions WHERE id=5")


if __name__ == "__main__":
    unittest.main()
