import unittest
from datetime import datetime

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import Base
from app.routers import calendar
from app.services.calendar_schedule import recurrence_starts


class CalendarSuppressionTest(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine)
        self.work_group = calendar.create_group(
            schemas.CalendarGroupCreate(name="Arbeit"), self.db
        )
        self.holiday_group = calendar.create_group(
            schemas.CalendarGroupCreate(
                name="Urlaub", suppresses_group_ids=[self.work_group.id]
            ),
            self.db,
        )

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def create_work(self, frequency="weekdays"):
        return calendar.create_event(
            schemas.CalendarEventCreate(
                title="Arbeit",
                start_at=datetime(2026, 9, 21, 6),
                end_at=datetime(2026, 9, 21, 15),
                recurrence_frequency=frequency,
                group_id=self.work_group.id,
            ),
            self.db,
        )

    def create_holiday(self):
        return calendar.create_event(
            schemas.CalendarEventCreate(
                title="Urlaub",
                start_at=datetime(2026, 9, 21, 6),
                end_at=datetime(2026, 9, 21, 10),
                group_id=self.holiday_group.id,
            ),
            self.db,
        )

    def assert_work_preserved(self, work):
        self.db.expire_all()
        self.assertEqual(work.start_at, datetime(2026, 9, 21, 6))
        self.assertEqual(work.end_at, datetime(2026, 9, 21, 15))
        self.assertEqual(work.exclusions, [])
        self.assertEqual(
            self.db.query(models.CalendarEvent)
            .filter(models.CalendarEvent.group_id == self.work_group.id)
            .count(),
            1,
        )

    def test_creating_suppression_preserves_original_events(self):
        for frequency in ("none", "weekdays"):
            with self.subTest(frequency=frequency):
                work = self.create_work(frequency)
                holiday = self.create_holiday()
                self.assert_work_preserved(work)
                calendar.delete_event(holiday.id, self.db)
                calendar.delete_event(work.id, self.db)

    def test_moving_and_deleting_suppression_leaves_no_stale_exclusions(self):
        work = self.create_work()
        holiday = self.create_holiday()
        calendar.update_event(
            holiday.id,
            schemas.CalendarEventUpdate(
                start_at=datetime(2026, 9, 22, 6),
                end_at=datetime(2026, 9, 22, 10),
            ),
            self.db,
        )
        self.assert_work_preserved(work)
        calendar.delete_event(holiday.id, self.db)
        self.assert_work_preserved(work)

    def test_creating_one_all_day_holiday_preserves_the_entire_work_series(self):
        work = self.create_work()
        original = schemas.CalendarEventRead.model_validate(work).model_dump()
        holiday = calendar.create_event(
            schemas.CalendarEventCreate(
                title="Urlaub",
                start_at=datetime(2026, 9, 24),
                end_at=datetime(2026, 9, 24, 23, 59),
                all_day=True,
                group_id=self.holiday_group.id,
            ),
            self.db,
        )
        self.assertNotEqual(holiday.id, work.id)
        self.db.expire_all()
        self.assertEqual(
            schemas.CalendarEventRead.model_validate(
                calendar.read_event(work.id, self.db)
            ).model_dump(),
            original,
        )
        self.assertEqual(self.db.query(models.CalendarEvent).count(), 2)

    def test_explicitly_deleted_occurrences_are_still_preserved(self):
        work = self.create_work()
        excluded_start = datetime(2026, 9, 23, 6)
        calendar.exclude_event_occurrence(
            work.id,
            schemas.CalendarEventExclusionRequest(occurrence_start_at=excluded_start),
            self.db,
        )
        holiday = self.create_holiday()
        calendar.delete_event(holiday.id, self.db)
        self.db.expire_all()
        self.assertEqual(
            [item.occurrence_start_at for item in work.exclusions], [excluded_start]
        )

    def test_truncating_series_preserves_started_occurrences_and_exclusions(self):
        work = self.create_work()
        excluded_start = datetime(2026, 9, 21, 6)
        calendar.exclude_event_occurrence(
            work.id, schemas.CalendarEventExclusionRequest(occurrence_start_at=excluded_start), self.db,
        )
        cutoff = datetime(2026, 9, 22, 12)
        response = calendar.truncate_event_series(
            work.id, schemas.CalendarEventTruncateRequest(cutoff=cutoff), self.db,
        )
        self.assertEqual(response.status_code, 204)
        self.assertEqual(
            list(recurrence_starts(work, datetime(2026, 9, 30))),
            [datetime(2026, 9, 21, 6), datetime(2026, 9, 22, 6)],
        )
        self.assertEqual(work.start_at, datetime(2026, 9, 21, 6))
        self.assertEqual(work.end_at, datetime(2026, 9, 21, 15))
        self.assertEqual([item.occurrence_start_at for item in work.exclusions], [excluded_start])
        self.assertEqual(schemas.CalendarEventRead.model_validate(work).occurrences_deleted_from, cutoff)

        calendar.truncate_event_series(
            work.id, schemas.CalendarEventTruncateRequest(cutoff=datetime(2026, 9, 25, 6)), self.db,
        )
        self.assertEqual(work.occurrences_deleted_from, cutoff)
        calendar.truncate_event_series(
            work.id, schemas.CalendarEventTruncateRequest(cutoff=datetime(2026, 9, 22, 6)), self.db,
        )
        self.assertEqual(list(recurrence_starts(work, datetime(2026, 9, 30))), [excluded_start])

    def test_truncation_respects_the_original_recurrence_end(self):
        work = self.create_work()
        until = datetime(2026, 9, 22, 6)
        calendar.update_event(work.id, schemas.CalendarEventUpdate(recurrence_until=until), self.db)
        calendar.truncate_event_series(
            work.id, schemas.CalendarEventTruncateRequest(cutoff=datetime(2026, 9, 24)), self.db,
        )
        self.assertEqual(list(recurrence_starts(work, datetime(2026, 9, 30)))[-1], until)
        self.assertEqual(work.recurrence_until, until)

    def test_truncation_requires_a_series_and_timezone_for_imports(self):
        item = self.create_work(frequency="none")
        naive_cutoff = schemas.CalendarEventTruncateRequest(cutoff=datetime(2026, 9, 22))
        with self.assertRaises(HTTPException) as single:
            calendar.truncate_event_series(item.id, naive_cutoff, self.db)
        self.assertEqual(single.exception.status_code, 409)

        item.ics_source = "BEGIN:VEVENT\r\nRRULE:FREQ=DAILY\r\nEND:VEVENT\r\n"
        self.db.commit()
        with self.assertRaises(HTTPException) as missing_timezone:
            calendar.truncate_event_series(item.id, naive_cutoff, self.db)
        self.assertEqual(missing_timezone.exception.status_code, 422)
        utc_cutoff = schemas.CalendarEventTruncateRequest.model_validate({"cutoff": "2026-09-22T00:00:00+02:00"})
        self.assertEqual(calendar.truncate_event_series(item.id, utc_cutoff, self.db).status_code, 204)
        self.assertEqual(item.occurrences_deleted_from, datetime(2026, 9, 21, 22))


if __name__ == "__main__":
    unittest.main()
