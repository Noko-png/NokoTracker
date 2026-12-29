from collections import defaultdict
from datetime import date, datetime, time, timedelta
from statistics import mean

from sqlalchemy.orm import Session

from .. import models, schemas
from .nutrition_service import calculate_meal_log_nutrition


KCAL_PER_KG = 7700
WINDOW_DAYS = 7


def calculate_energy_balance(
    db: Session, user_id: int, as_of: date, history_days: int,
) -> schemas.EnergyBalanceRead:
    start = as_of - timedelta(days=WINDOW_DAYS)
    history_start = as_of - timedelta(days=history_days - 1)
    first_day = min(start, history_start)
    measured_from = datetime.combine(first_day - timedelta(days=6), time.min)
    tomorrow = datetime.combine(as_of + timedelta(days=1), time.min)

    measurements = defaultdict(list)
    for measured_at, weight in db.query(models.WeightEntry.measured_at, models.WeightEntry.weight_kg).filter(
        models.WeightEntry.user_id == user_id,
        models.WeightEntry.measured_at >= measured_from,
        models.WeightEntry.measured_at < tomorrow,
    ):
        measurements[measured_at.date()].append(weight)
    daily_weights = {day: mean(values) for day, values in measurements.items()}
    imported_trend = dict(db.query(models.WeightTrendEntry.day, models.WeightTrendEntry.weight_kg).filter(
        models.WeightTrendEntry.user_id == user_id,
        models.WeightTrendEntry.day >= first_day,
        models.WeightTrendEntry.day <= as_of,
    ).all())

    history = []
    for offset in range((as_of - first_day).days + 1):
        day = first_day + timedelta(days=offset)
        weight = daily_weights.get(day)
        trend = imported_trend.get(day)
        source = "imported" if trend is not None else None
        if trend is None:
            recent = [
                daily_weights[prior]
                for days_ago in range(WINDOW_DAYS)
                if (prior := day - timedelta(days=days_ago)) in daily_weights
            ]
            if len(recent) >= 3:
                trend = mean(recent)
                source = "calculated"
        history.append(schemas.WeightHistoryDay(day=day, weight_kg=weight, trend_kg=trend, trend_source=source))

    intake_by_day = defaultdict(float)
    for log in db.query(models.MealLog).filter(
        models.MealLog.user_id == user_id,
        models.MealLog.eaten_at >= datetime.combine(start, time.min),
        models.MealLog.eaten_at < datetime.combine(as_of, time.min),
    ):
        intake_by_day[log.eaten_at.date()] += calculate_meal_log_nutrition(log)["calories"]
    logged = [calories for calories in intake_by_day.values() if calories > 0]
    intake = mean(logged) if logged else None
    start_trend = history[(start - first_day).days].trend_kg
    current_trend = history[-1].trend_kg
    expenditure = None
    if len(logged) == WINDOW_DAYS and start_trend is not None and current_trend is not None:
        candidate = intake - (current_trend - start_trend) * KCAL_PER_KG / WINDOW_DAYS
        if candidate > 0:
            expenditure = candidate
    return schemas.EnergyBalanceRead(
        start_day=start,
        as_of=as_of,
        nutrition_days=len(logged),
        intake_kcal=intake,
        expenditure_kcal=expenditure,
        start_trend_kg=start_trend,
        current_trend_kg=current_trend,
        kcal_per_kg=KCAL_PER_KG,
        history=[row for row in history if row.day >= history_start and (row.weight_kg is not None or row.trend_kg is not None)],
    )
