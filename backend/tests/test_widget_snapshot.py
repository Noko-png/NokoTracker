import unittest
from datetime import datetime, timezone
from unittest.mock import patch

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app import models
from app.database import Base, DATABASE_LOCK
from app.services.calendar_ics import _expand_records
from app.services.widget_snapshot import read_widget_snapshot


class WidgetSnapshotTest(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        self.addCleanup(self.engine.dispose)
        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine)
        self.addCleanup(self.db.close)
        self.profile = models.User(
            username="Lea", daily_calories=2200.5, protein_percent=30, fat_percent=20, carbs_percent=50,
        )
        self.other_profile = models.User(
            username="Kai", daily_calories=2800, protein_percent=25, fat_percent=0, carbs_percent=75,
        )
        self.db.add_all([self.profile, self.other_profile])

    def read(self, now="2026-12-22T09:00:00+01:00", profile="Lea"):
        self.db.commit()
        return read_widget_snapshot(self.db, profile, "Europe/Berlin", datetime.fromisoformat(now))

    def test_selects_profile_and_today_but_uses_shared_household_calendar(self):
        hidden = models.CalendarGroup(name="Versteckt", hide_from_dashboard_and_month=True)
        self.db.add_all([
            models.MealLog(
                user=self.profile, quick_add_name="Heute", quick_calories=454.5,
                quick_protein=24.5, quick_carbs=41.25, quick_fat=12.4,
                eaten_at=datetime(2026, 12, 23, 0, 10),
            ),
            models.MealLog(
                user=self.profile, quick_add_name="Gestern", quick_calories=500,
                eaten_at=datetime(2026, 12, 22, 23, 50),
            ),
            models.MealLog(
                user=self.other_profile, quick_add_name="Anderes Profil", quick_calories=900,
                quick_protein=10, quick_carbs=10, quick_fat=10,
                eaten_at=datetime(2026, 12, 23, 0, 10),
            ),
            models.CalendarEvent(
                user=self.profile, title="Offen", entry_type="task", start_at=datetime(2026, 12, 22, 23, 55),
            ),
            models.CalendarEvent(
                user=self.profile, title="Schon erledigt", entry_type="task", is_completed=True,
                start_at=datetime(2026, 12, 23, 0, 40),
            ),
            models.CalendarEvent(
                user=self.other_profile, title="Privates ToDo", entry_type="task",
                start_at=datetime(2026, 12, 23, 0, 45),
            ),
            models.CalendarEvent(
                title="Läuft gerade", start_at=datetime(2026, 12, 23, 0), end_at=datetime(2026, 12, 23, 1),
            ),
            models.CalendarEvent(
                title="Ausgeblendet", group=hidden, start_at=datetime(2026, 12, 23, 6),
            ),
            models.CalendarEvent(
                user=self.other_profile, title="Gemeinsamer Termin", start_at=datetime(2026, 12, 23, 7, 10),
            ),
        ])

        self.assertEqual(self.read("2026-12-22T23:30:00+00:00"), {
            "calories": 455,
            "calorie_goal": 2200.5,
            "protein": 24.5,
            "protein_goal": 165.04,
            "carbs": 41.25,
            "carbs_goal": 275.06,
            "fat": 12.4,
            "fat_goal": 48.9,
            "open_todos": 1,
            "next_event": "Gemeinsamer Termin",
            "next_event_at": "2026-12-23T07:10:00+01:00",
            "next_event_all_day": False,
        })

    def test_unknown_profile_cannot_export_household_calendar(self):
        self.db.add(models.CalendarEvent(title="Intern", start_at=datetime(2026, 12, 24)))
        self.assertIsNone(self.read(profile="lea"))

    def test_respects_training_shifts_exclusions_rotations_and_suppression(self):
        visible = models.CalendarGroup(name="Training")
        suppressed = models.CalendarGroup(name="Pause", hide_from_dashboard_and_month=True)
        plan1 = models.TrainingPlan(name="A", user=self.profile)
        plan2 = models.TrainingPlan(name="B", user=self.profile)
        self.db.add_all([visible, suppressed, plan1, plan2])
        self.db.flush()
        suppressed.suppresses_group_ids = [visible.id]
        self.db.add_all([
            models.CalendarEvent(
                title="Training", user=self.profile, group=visible,
                start_at=datetime(2026, 12, 18, 8), end_at=datetime(2026, 12, 18, 10),
                recurrence_frequency="cycle", training_plan_id=plan1.id,
                training_plan_links=[
                    models.CalendarEventTrainingPlan(position=0, plan=plan1),
                    models.CalendarEventTrainingPlan(position=1, plan=plan2),
                ],
                shifts=[models.CalendarEventShift(occurrence_start_at=datetime(2026, 12, 21, 8), direction="advance")],
                exclusions=[models.CalendarEventExclusion(occurrence_start_at=datetime(2026, 12, 20, 8))],
            ),
            models.CalendarEvent(
                title="Pause", group=suppressed,
                start_at=datetime(2026, 12, 21, 7), end_at=datetime(2026, 12, 21, 9),
            ),
        ])

        snapshot = self.read("2026-12-20T06:00:00+01:00")
        self.assertEqual(snapshot["next_event"], "B · Training")
        self.assertEqual(snapshot["next_event_at"], "2026-12-21T09:00:00+01:00")
        other_snapshot = self.read("2026-12-20T06:00:00+01:00", profile="Kai")
        self.assertEqual(other_snapshot["next_event"], "Training")
        self.assertEqual(other_snapshot["next_event_at"], snapshot["next_event_at"])

    def test_supports_imported_occurrences_without_holding_the_database_lock(self):
        self.db.add(models.CalendarEvent(
            title="Import", start_at=datetime(2026, 12, 21, 12), ics_timezone="Europe/Berlin",
            ics_source="\r\n".join([
                "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Test//DE", "BEGIN:VEVENT",
                "UID:appointment@example.test", "DTSTAMP:20261221T060000Z", "DTSTART:20261221T110000Z",
                "DURATION:PT1H", "RRULE:FREQ=DAILY;COUNT=4", "SUMMARY:Import",
                "END:VEVENT", "END:VCALENDAR", "",
            ]),
            exclusions=[models.CalendarEventExclusion(occurrence_start_at=datetime(2026, 12, 22, 11))],
        ))

        def expand(operation, data):
            self.assertEqual(operation, "expand")
            self.assertFalse(DATABASE_LOCK.locked())
            self.assertFalse(self.db.in_transaction())
            rows = _expand_records(data["events"], data["start"], data["end"], data["timezone"])
            for row in rows:
                for key in ("start_at", "end_at", "ics_occurrence_start_utc"):
                    row[key] = row[key].isoformat()
            return rows

        with patch("app.services.widget_snapshot.run_ics_worker", side_effect=expand):
            snapshot = self.read()
        self.assertEqual(snapshot["next_event"], "Import")
        self.assertEqual(snapshot["next_event_at"], "2026-12-23T12:00:00+01:00")

    def test_import_search_stops_at_the_first_window_with_an_upcoming_event(self):
        appointment_start = datetime(2026, 12, 22, 12, tzinfo=timezone.utc)
        self.db.add(models.CalendarEvent(
            id=10, title="Import", start_at=appointment_start, ics_source="worker fixture",
        ))

        with patch("app.services.widget_snapshot.run_ics_worker", return_value=[{
            "id": 10, "title": "Import", "start_at": "2026-12-22T13:00:00",
            "end_at": "2026-12-22T14:00:00", "ics_occurrence_start_utc": appointment_start.isoformat(),
            "all_day": False,
        }]) as worker:
            snapshot = self.read()
        self.assertEqual(snapshot["next_event_at"], "2026-12-22T13:00:00+01:00")
        worker.assert_called_once()
        _, window = worker.call_args.args
        self.assertEqual(window["start"], datetime(2026, 12, 22))
        self.assertEqual(window["end"], datetime(2026, 12, 23, 9))

    def test_still_finds_future_native_single_event_beyond_a_year(self):
        self.db.add(models.CalendarEvent(
            title="Ganztägig", start_at=datetime(2028, 1, 15), all_day=True,
        ))
        snapshot = self.read()
        self.assertEqual(snapshot["next_event_at"], "2028-01-15T00:00:00+01:00")
        self.assertTrue(snapshot["next_event_all_day"])

    def test_no_events_leave_calendar_values_empty(self):
        self.assertEqual(self.read(profile="Kai"), {
            "calories": 0, "calorie_goal": 2800,
            "protein": 0, "protein_goal": 175,
            "carbs": 0, "carbs_goal": 525,
            "fat": 0, "fat_goal": 0,
            "open_todos": 0, "next_event": None,
            "next_event_at": None, "next_event_all_day": None,
        })
