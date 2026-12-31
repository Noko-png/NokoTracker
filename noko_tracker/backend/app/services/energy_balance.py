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
    history_start = as_of - timedelta(days=history_days - 1) if history_days else None
    tomorrow = datetime.combine(as_of + timedelta(days=1), time.min)

    weight_query = db.query(models.WeightEntry.measured_at, models.WeightEntry.weight_kg).filter(
        models.WeightEntry.user_id == user_id,
        models.WeightEntry.measured_at < tomorrow,
    )
    trend_query = db.query(models.WeightTrendEntry.day, models.WeightTrendEntry.weight_kg).filter(
        models.WeightTrendEntry.user_id == user_id,
        models.WeightTrendEntry.day <= as_of,
    )
    if history_start is not None:
        first_day = min(start - timedelta(days=WINDOW_DAYS), history_start)
        measured_from = datetime.combine(first_day - timedelta(days=WINDOW_DAYS - 1), time.min)
        weight_query = weight_query.filter(models.WeightEntry.measured_at >= measured_from)
        trend_query = trend_query.filter(models.WeightTrendEntry.day >= first_day)

    measurements = defaultdict(list)
    for measured_at, weight in weight_query:
        measurements[measured_at.date()].append(weight)
    daily_weights = {day: mean(values) for day, values in measurements.items()}
    imported_trend = dict(trend_query.all())

    chart_days = {start, as_of, *imported_trend}
    for day in daily_weights:
        # A weigh-in can affect the rolling trend for up to six subsequent days.
        chart_days.update(day + timedelta(days=offset) for offset in range(min(WINDOW_DAYS, (as_of - day).days + 1)))

    history = {}
    for day in sorted(chart_days):
        weight = daily_weights.get(day)
        trend = imported_trend.get(day)
        source = "imported" if trend is not None else None
        if trend is None:
            recent = [
                daily_weights[prior]
                for days_ago in range(min(WINDOW_DAYS, day.toordinal()))
                if (prior := day - timedelta(days=days_ago)) in daily_weights
            ]
            if len(recent) >= 3:
                trend = mean(recent)
                source = "calculated"
        history[day] = schemas.WeightHistoryDay(day=day, weight_kg=weight, trend_kg=trend, trend_source=source)

    intake_by_day = defaultdict(float)
    for log in db.query(models.MealLog).filter(
        models.MealLog.user_id == user_id,
        models.MealLog.eaten_at >= datetime.combine(start, time.min),
        models.MealLog.eaten_at < datetime.combine(as_of, time.min),
    ):
        intake_by_day[log.eaten_at.date()] += calculate_meal_log_nutrition(log)["calories"]
    intake = mean(intake_by_day.values()) if intake_by_day else None
    def latest_trend(day):
        cutoff = day - timedelta(days=WINDOW_DAYS)
        candidates = [row for row in history.values() if cutoff <= row.day <= day and row.trend_kg is not None]
        return candidates[-1] if candidates else None

    start_row = latest_trend(start)
    current_row = latest_trend(as_of)
    start_trend = start_row.trend_kg if start_row else None
    current_trend = current_row.trend_kg if current_row else None
    elapsed_days = (current_row.day - start_row.day).days if start_row and current_row else 0
    expenditure = None
    if intake is not None and elapsed_days > 0:
        candidate = intake - (current_trend - start_trend) * KCAL_PER_KG / elapsed_days
        if candidate > 0:
            expenditure = candidate
    return schemas.EnergyBalanceRead(
        start_day=start,
        as_of=as_of,
        nutrition_days=len(intake_by_day),
        intake_kcal=intake,
        expenditure_kcal=expenditure,
        start_trend_kg=start_trend,
        current_trend_kg=current_trend,
        start_trend_day=start_row.day if start_row else None,
        current_trend_day=current_row.day if current_row else None,
        kcal_per_kg=KCAL_PER_KG,
        history=[
            row for row in history.values()
            if (history_start is None or row.day >= history_start) and (row.weight_kg is not None or row.trend_kg is not None)
        ],
    )
