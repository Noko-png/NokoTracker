import unittest
from datetime import date, datetime, time, timedelta

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app import models
from app.services.energy_balance import calculate_energy_balance


class EnergyBalanceTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        models.Base.metadata.create_all(self.engine)
        self.db = Session(self.engine)
        self.addCleanup(self.engine.dispose)
        self.addCleanup(self.db.close)
        self.today = date(2026, 12, 30)
        self.start = self.today - timedelta(days=7)
        self.db.add_all([models.User(id=1, username="Test"), models.User(id=2, username="Anderes Profil")])
        self.db.commit()

    def log(self, day, calories, user_id=1):
        return models.MealLog(
            user_id=user_id, eaten_at=datetime.combine(day, time(12)),
            quick_add_name="Tagessumme", quick_calories=calories, quantity=1, unit="quick",
        )

    def test_imported_trend_and_seven_completed_days_determine_expenditure(self):
        self.db.add_all([
            models.WeightTrendEntry(user_id=1, day=self.start, weight_kg=80),
            models.WeightTrendEntry(user_id=1, day=self.today, weight_kg=79.5),
            models.WeightTrendEntry(user_id=2, day=self.today, weight_kg=100),
            self.log(self.today, 9999),
            self.log(self.start, 9999, user_id=2),
        ])
        self.db.add_all([self.log(self.start + timedelta(days=offset), 2500) for offset in range(7)])
        self.db.commit()

        result = calculate_energy_balance(self.db, 1, self.today, 30)
        self.assertEqual(result.nutrition_days, 7)
        self.assertEqual(result.intake_kcal, 2500)
        self.assertEqual(result.expenditure_kcal, 3050)
        self.assertEqual(result.current_trend_kg, 79.5)
        self.assertIsNone(result.history[-1].weight_kg)
        self.assertEqual(result.history[-1].trend_source, "imported")

    def test_unlogged_days_are_ignored_and_multiple_weighings_count_as_one_day(self):
        for offset in (0, 1, 2):
            day = self.today - timedelta(days=offset)
            self.db.add(models.WeightEntry(user_id=1, measured_at=datetime.combine(day, time(8)), weight_kg=80 + offset))
        self.db.add(models.WeightEntry(user_id=1, measured_at=datetime.combine(self.today, time(20)), weight_kg=82))
        self.db.add(models.WeightTrendEntry(user_id=1, day=self.start, weight_kg=82))
        self.db.add(self.log(self.start - timedelta(days=1), 9999))
        self.db.add_all([self.log(self.start + timedelta(days=offset), 2200) for offset in range(6)])
        self.db.commit()

        result = calculate_energy_balance(self.db, 1, self.today, 30)
        self.assertEqual(result.nutrition_days, 6)
        self.assertEqual(result.intake_kcal, 2200)
        self.assertAlmostEqual(result.expenditure_kcal, 2200 + (82 - (81 + 1 / 3)) * 7700 / 7)
        self.assertAlmostEqual(result.current_trend_kg, 81 + 1 / 3)
        self.assertEqual(result.history[-1].weight_kg, 81)
        self.assertEqual(result.history[-1].trend_source, "calculated")
        self.assertIsNone(result.history[-2].trend_kg)

    def test_missing_today_trend_uses_latest_available_day_and_its_actual_interval(self):
        self.today = date(2026, 12, 31)
        self.start = self.today - timedelta(days=7)
        self.db.add_all([
            models.WeightTrendEntry(user_id=1, day=self.start, weight_kg=82.73),
            models.WeightTrendEntry(user_id=1, day=self.today - timedelta(days=1), weight_kg=82.91),
            self.log(self.start, 2191),
        ])
        self.db.commit()
        for history_days in (0, 1, 30):
            result = calculate_energy_balance(self.db, 1, self.today, history_days)
            self.assertEqual(result.start_trend_day, self.start)
            self.assertEqual(result.current_trend_day, self.today - timedelta(days=1))
            self.assertAlmostEqual(result.expenditure_kcal, 2191 - (82.91 - 82.73) * 7700 / 6)

    def test_outdated_or_identical_trend_dates_do_not_produce_an_estimate(self):
        self.db.add_all([
            models.WeightTrendEntry(user_id=1, day=self.start - timedelta(days=8), weight_kg=80),
            models.WeightTrendEntry(user_id=1, day=self.start, weight_kg=79),
            self.log(self.start, 2000),
        ])
        self.db.commit()
        result = calculate_energy_balance(self.db, 1, self.today, 1)
        self.assertEqual(result.start_trend_day, self.start)
        self.assertEqual(result.current_trend_day, self.start)
        self.assertIsNone(result.expenditure_kcal)
        self.db.delete(self.db.query(models.WeightTrendEntry).filter_by(day=self.start).one())
        self.db.commit()
        result = calculate_energy_balance(self.db, 1, self.today, 1)
        self.assertIsNone(result.start_trend_kg)
        self.assertIsNone(result.current_trend_kg)
        self.assertIsNone(result.expenditure_kcal)

    def test_entire_history_does_not_change_the_seven_day_window(self):
        old_day = self.today - timedelta(days=1500)
        self.db.add_all([
            models.WeightTrendEntry(user_id=1, day=old_day, weight_kg=77),
            models.WeightTrendEntry(user_id=1, day=self.start, weight_kg=80),
            models.WeightTrendEntry(user_id=1, day=self.today, weight_kg=80),
            self.log(old_day, 1234),
        ])
        self.db.commit()

        full = calculate_energy_balance(self.db, 1, self.today, 0)
        recent = calculate_energy_balance(self.db, 1, self.today, 30)
        self.assertEqual(full.history[0].day, old_day)
        self.assertEqual(full.history[1:], recent.history)
        self.assertEqual(full.nutrition_days, 0)
        self.assertIsNone(full.intake_kcal)
        self.assertIsNone(full.expenditure_kcal)

        self.db.add_all([self.log(self.start, 0), self.log(self.start + timedelta(days=1), 2000)])
        self.db.commit()
        partial = calculate_energy_balance(self.db, 1, self.today, 0)
        self.assertEqual(partial.nutrition_days, 2)
        self.assertEqual(partial.expenditure_kcal, 1000)
