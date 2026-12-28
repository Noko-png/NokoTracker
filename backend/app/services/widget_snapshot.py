"""Read the dashboard values sent to the Home Assistant widget."""

import logging
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, time, timedelta, timezone
from math import floor
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload, selectinload

from .. import models
from ..database import DATABASE_LOCK
from .calendar_ics import run_ics_worker
from .calendar_schedule import local_time, recurrence_starts
from .nutrition_service import calculate_day_nutrition


LOGGER = logging.getLogger(__name__)
LOOKAHEAD = timedelta(days=370)


@dataclass(frozen=True)
class _Occurrence:
    event: models.CalendarEvent
    title: str
    start: datetime
    end: datetime
    all_day: bool


def _utc(local: datetime, zone: ZoneInfo) -> datetime:
    return local.replace(tzinfo=zone).astimezone(timezone.utc)


def _native_occurrences(
    event: models.CalendarEvent, now: datetime, end: datetime, zone: ZoneInfo, profile_id: int,
):
    base = local_time(event.start_at)
    base_end = local_time(event.end_at) if event.end_at else None
    if event.all_day:
        days = (base_end.date() - base.date()).days + 1 if base_end else 1
        duration = timedelta(days=max(1, days))
    else:
        duration = base_end - base if base_end else timedelta(hours=1)
        if duration <= timedelta(0):
            duration = timedelta(minutes=1)
    if event.recurrence_until and local_time(event.recurrence_until) <= now - duration:
        return
    if event.occurrences_deleted_from and local_time(event.occurrences_deleted_from) <= now - duration:
        return
    excluded = {local_time(row.occurrence_start_at) for row in event.exclusions}
    plans = event.training_plans
    for index, start in enumerate(recurrence_starts(event, end)):
        if start in excluded:
            continue
        if event.all_day:
            start = datetime.combine(start.date(), time.min)
        finish = start + duration
        if finish <= now:
            continue

        title = event.title
        if len(plans) > 1:
            plan = plans[index % len(plans)]
            if plan.user_id == profile_id and plan.name != title:
                title = f"{plan.name} · {title}"
        yield _Occurrence(event, title, _utc(start, zone), _utc(finish, zone), event.all_day)


def _ics_occurrences(
    events: list[models.CalendarEvent], start: datetime, end: datetime, zone: ZoneInfo
):
    if not events:
        return
    records = [{
        "id": event.id,
        "title": event.title,
        "source": event.ics_source,
        "timezone": event.ics_timezone,
        "exclusions": [local_time(row.occurrence_start_at).isoformat() for row in event.exclusions],
        "occurrences_deleted_from": event.occurrences_deleted_from,
    } for event in events]
    rows = run_ics_worker("expand", {"events": records, "start": start, "end": end, "timezone": zone.key})
    by_id = {event.id: event for event in events}
    for row in rows:
        local_start = datetime.fromisoformat(row["start_at"])
        local_end = datetime.fromisoformat(row["end_at"])
        if row["all_day"]:
            occurrence_start = _utc(local_start, zone)
            occurrence_end = _utc(datetime.combine(local_end.date() + timedelta(days=1), time.min), zone)
        else:
            occurrence_start = datetime.fromisoformat(row["ics_occurrence_start_utc"])
            occurrence_end = _utc(local_end, zone)
            if occurrence_end <= occurrence_start:
                occurrence_end = occurrence_start + timedelta(minutes=1)
        yield _Occurrence(by_id[row["id"]], row["title"], occurrence_start, occurrence_end, row["all_day"])


def _visible_start(occurrence: _Occurrence, blockers: list[_Occurrence], now: datetime):
    start = occurrence.start
    for blocker in blockers:
        if blocker.start >= occurrence.end:
            break
        if blocker.event.id == occurrence.event.id or blocker.end <= start:
            continue
        if now <= start < blocker.start:
            return start
        start = blocker.end
        if start >= occurrence.end:
            return None
    return start if start >= now and start < occurrence.end else None


def _next_occurrence(occurrences: list[_Occurrence], now: datetime):
    blockers_by_group = defaultdict(list)
    for occurrence in sorted(occurrences, key=lambda row: row.start):
        group = occurrence.event.group
        if not group:
            continue
        for group_id in group.suppresses_group_ids or []:
            if group_id != occurrence.event.group_id:
                blockers_by_group[group_id].append(occurrence)

    next_start = None
    next_occurrence = None
    for occurrence in occurrences:
        group = occurrence.event.group
        if occurrence.event.is_completed or (group and group.hide_from_dashboard_and_month):
            continue
        blockers = blockers_by_group.get(occurrence.event.group_id, [])
        start = _visible_start(occurrence, blockers, now)
        if start is not None and (next_start is None or start < next_start):
            next_start = start
            next_occurrence = occurrence
    return next_occurrence, next_start


def _next_calendar_event(
    native: list[_Occurrence], imported: list[models.CalendarEvent], now: datetime, zone: ZoneInfo,
):
    if not imported:
        return _next_occurrence(native, now)
    local_now = local_time(now.astimezone(zone))
    range_start = datetime.combine(local_now.date(), time.min)
    imported_occurrences = {}
    for lookahead in (timedelta(days=1), timedelta(days=7), timedelta(days=31), LOOKAHEAD):
        range_end = local_now + lookahead
        try:
            for occurrence in _ics_occurrences(imported, range_start, range_end, zone):
                key = occurrence.event.id, occurrence.start, occurrence.end
                imported_occurrences[key] = occurrence
        except HTTPException:
            LOGGER.warning("Imported calendar occurrences unavailable for the Home Assistant widget.")
            break
        # A later import window cannot displace an occurrence before its start.
        selected, start = _next_occurrence(native + list(imported_occurrences.values()), now)
        if start is not None and start < _utc(range_end, zone):
            return selected, start
        range_start = range_end
    return _next_occurrence(native + list(imported_occurrences.values()), now)


def read_widget_snapshot(
    db: Session, profile_name: str, timezone_name: str, now: datetime | None = None
) -> dict | None:
    """Use a fresh session so a restore cannot mix data from two database generations."""
    zone = ZoneInfo(timezone_name)
    if now is None:
        now = datetime.now(timezone.utc)
    elif now.tzinfo is None:
        now = now.replace(tzinfo=zone)
    local_now = local_time(now.astimezone(zone))
    with DATABASE_LOCK, db.begin():
        profile_id = db.query(models.User.id).filter(models.User.username == profile_name).scalar()
        if profile_id is None:
            return None
        nutrition = calculate_day_nutrition(user_id=profile_id, date=local_now.date(), db=db)
        open_todos = db.query(models.CalendarEvent).filter(
            models.CalendarEvent.user_id == profile_id,
            models.CalendarEvent.entry_type == "task",
            models.CalendarEvent.is_completed.is_(False),
        ).count()
        # Like the calendar in NokoTracker, non-task entries are shared household data.
        yesterday = datetime.combine(local_now.date() - timedelta(days=1), time.min)
        events = db.query(models.CalendarEvent).options(
            joinedload(models.CalendarEvent.group),
            joinedload(models.CalendarEvent.training_plan),
            selectinload(models.CalendarEvent.training_plan_links).joinedload(models.CalendarEventTrainingPlan.plan),
            selectinload(models.CalendarEvent.shifts),
            selectinload(models.CalendarEvent.exclusions),
        ).filter(
            models.CalendarEvent.entry_type == "event",
            or_(
                models.CalendarEvent.ics_source.is_not(None),
                models.CalendarEvent.recurrence_frequency != "none",
                models.CalendarEvent.start_at >= yesterday,
                models.CalendarEvent.end_at >= yesterday,
            ),
        ).order_by(models.CalendarEvent.id).all()
        # The event graphs above are loaded eagerly. Release SQLite before the
        # calendar worker starts, including when a stored ICS source is slow.
        db.expunge_all()

    end = local_now + LOOKAHEAD
    native = []
    imported = []
    for event in events:
        if event.is_ics:
            imported.append(event)
            continue
        horizon = max(end, local_time(event.start_at)) if event.recurrence_frequency == "none" else end
        native.extend(_native_occurrences(event, local_now, horizon, zone, profile_id))
    selected, start = _next_calendar_event(native, imported, now.astimezone(timezone.utc), zone)
    totals = nutrition["totals"]
    goals = nutrition["goals"]
    return {
        "calories": floor(totals["calories"] + 0.5),
        "calorie_goal": goals["calories"],
        "protein": totals["protein"],
        "protein_goal": goals["protein"],
        "carbs": totals["carbs"],
        "carbs_goal": goals["carbs"],
        "fat": totals["fat"],
        "fat_goal": goals["fat"],
        "open_todos": open_todos,
        "next_event": selected.title[:255] if selected else None,
        "next_event_at": start.astimezone(zone).isoformat() if start else None,
        "next_event_all_day": selected.all_day and start == selected.start if selected else None,
    }
