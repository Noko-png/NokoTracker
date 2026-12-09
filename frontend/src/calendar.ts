import type { CalendarEvent, CalendarEventShift, CalendarGroup } from "./api/client";

export type CalendarOccurrence = {
  key: string;
  date: string;
  event: CalendarEvent;
  occurrenceStartAt: Date;
  trainingPlanId: number | null;
  trainingPlanName: string | null;
  allDay: boolean;
  startAt: Date;
  endAt: Date | null;
};

type EventInterval = {
  event: CalendarEvent;
  occurrenceStartAt: Date;
  trainingPlanId: number | null;
  trainingPlanName: string | null;
  startAt: Date;
  endAt: Date;
};

type Interval = [number, number];

export function getLocalDate(date = new Date()) {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

export function dateFromLocalValue(value: string) {
  return new Date(`${value}T00:00:00`);
}

export function dateAtEndOfDay(value: string) {
  return new Date(`${value}T23:59:59`);
}

export function addDays(date: Date, amount: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

export function withCalendarDate<Form extends { date: string; end_date: string }>(
  form: Form,
  date: string,
): Form {
  return {
    ...form,
    date,
    end_date:
      !form.end_date || form.end_date === form.date || form.end_date < date
        ? date
        : form.end_date,
  };
}

function recurrenceDate(
  base: Date,
  frequency: CalendarEvent["recurrence_frequency"],
  interval: number,
  index: number,
) {
  const next = new Date(base);
  if (frequency === "daily") {
    next.setDate(base.getDate() + interval * index);
  }
  if (frequency === "weekdays" || frequency === "weekends") {
    next.setDate(base.getDate() + index);
  }
  if (frequency === "weekly") {
    next.setDate(base.getDate() + interval * index * 7);
  }
  if (frequency === "monthly" || frequency === "yearly") {
    // Always anchor to the original date, so February cannot shift later months.
    next.setDate(1);
    if (frequency === "monthly") next.setMonth(base.getMonth() + interval * index);
    else next.setFullYear(base.getFullYear() + interval * index);
    const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    next.setDate(Math.min(base.getDate(), lastDay));
  }
  return next;
}

export function calendarWeekStart(value: Date) {
  const weekStart = new Date(value);
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  return weekStart;
}

function groupedRecurrenceMatchesDate(
  baseStart: Date,
  occurrenceStart: Date,
  frequency: CalendarEvent["recurrence_frequency"],
  interval: number,
) {
  const day = occurrenceStart.getDay();
  const matchesDay =
    frequency === "weekdays"
      ? day >= 1 && day <= 5
      : frequency === "weekends"
        ? day === 0 || day === 6
        : true;

  if (!matchesDay) {
    return false;
  }
  if (frequency !== "weekdays" && frequency !== "weekends") {
    return true;
  }

  const millisecondsPerWeek = 7 * 24 * 60 * 60 * 1000;
  const weekDistance = Math.round(
    (calendarWeekStart(occurrenceStart).getTime() -
      calendarWeekStart(baseStart).getTime()) /
      millisecondsPerWeek,
  );
  return weekDistance % Math.max(interval, 1) === 0;
}

export type CalendarRecurrence = Pick<CalendarEvent,
  "start_at" | "recurrence_frequency" | "recurrence_interval" | "recurrence_until" | "occurrences_deleted_from" | "is_ics"
> & Pick<CalendarEvent, "cycle_training_days" | "cycle_rest_days" | "shifts">;

export function calendarShiftDays(shift: CalendarEventShift): number {
  return shift.direction === "advance" ? -shift.days : shift.days;
}

export function* getRecurrenceStarts(
  rule: CalendarRecurrence,
  rangeEnd: Date,
  limit = Infinity,
): Generator<Date> {
  const base = new Date(rule.start_at);
  const frequency = rule.recurrence_frequency ?? "none";
  const interval = rule.recurrence_interval;
  const trainingDays = rule.cycle_training_days ?? 2;
  const restDays = rule.cycle_rest_days ?? 1;
  const until = rule.recurrence_until ? new Date(rule.recurrence_until) : rangeEnd;
  const deletedFrom = !rule.is_ics && rule.occurrences_deleted_from ? new Date(rule.occurrences_deleted_from) : null;
  if (!Number.isFinite(base.getTime()) || !Number.isFinite(until.getTime()) ||
      !Number.isInteger(interval) || interval < 1 || limit < 1) return;
  if (frequency === "cycle" &&
      (!Number.isInteger(trainingDays) || trainingDays < 1 || trainingDays > 31 ||
       !Number.isInteger(restDays) || restDays < 1 || restDays > 31)) return;
  const shifts = frequency === "cycle"
    ? [...(rule.shifts ?? [])].sort((a, b) => a.id - b.id)
        .filter((shift) => Number.isInteger(shift.days) && shift.days > 0)
        .map((shift) => ({
          start: new Date(shift.occurrence_start_at),
          days: calendarShiftDays(shift),
        }))
    : [];
  let emitted = 0;
  for (let index = 0; ; index += 1) {
    let start = frequency === "cycle"
      ? addDays(base, Math.floor(index / trainingDays) * (trainingDays + restDays) + index % trainingDays)
      : recurrenceDate(base, frequency, interval, index);
    // Replay shifts at their original anchors in the order they were applied.
    for (const shift of shifts) {
      if (start >= shift.start) {
        start = addDays(start, shift.days);
        start.setHours(base.getHours(), base.getMinutes(), base.getSeconds(), base.getMilliseconds());
      }
    }
    if (!Number.isFinite(start.getTime()) || start > rangeEnd || start > until ||
        (deletedFrom && start >= deletedFrom)) return;
    if (groupedRecurrenceMatchesDate(base, start, frequency, interval)) {
      yield start;
      if (++emitted >= limit) return;
    }
    if (frequency === "none") return;
  }
}

export function canAdvanceTrainingOccurrence(
  event: CalendarRecurrence & Pick<CalendarEvent, "exclusions">,
  start: Date,
): boolean {
  const timestamp = start.getTime();
  const destination = addDays(start, -1).getTime();
  if (event.recurrence_frequency !== "cycle" || !Number.isFinite(timestamp) ||
      event.exclusions.some((item) => {
        const excluded = new Date(item.occurrence_start_at).getTime();
        return excluded === timestamp || excluded === destination;
      })) return false;

  const day = startOfDay(start);
  const previousDay = addDays(day, -1);
  for (const occurrence of getRecurrenceStarts(event, start)) {
    if (occurrence >= previousDay && occurrence < day) return false;
    if (occurrence.getTime() === timestamp) return true;
  }
  return false;
}

export type CalendarRecurrenceForm = {
  date: string;
  recurrence_frequency: CalendarEvent["recurrence_frequency"];
  recurrence_interval: string;
  recurrence_until: string;
  cycle_training_days?: string;
  cycle_rest_days?: string;
};

export function recurrenceUnit(frequency: CalendarEvent["recurrence_frequency"]) {
  if (frequency === "daily" || frequency === "cycle") return "Tage";
  if (frequency === "monthly") return "Monate";
  if (frequency === "yearly") return "Jahre";
  return "Wochen";
}

export function recurrenceFormRule(
  form: CalendarRecurrenceForm,
  shifts?: CalendarEvent["shifts"],
): CalendarRecurrence {
  return {
    start_at: `${form.date}T00:00:00`,
    recurrence_frequency: form.recurrence_frequency,
    recurrence_interval: form.recurrence_frequency === "cycle" ? 1 : Number(form.recurrence_interval),
    recurrence_until: form.recurrence_until ? `${form.recurrence_until}T23:59:59` : null,
    cycle_training_days: Number(form.cycle_training_days ?? "2"),
    cycle_rest_days: Number(form.cycle_rest_days ?? "1"),
    // Form previews and their shift anchors both use midnight.
    ...(shifts?.length ? { shifts: shifts.map((shift) => ({
      ...shift,
      occurrence_start_at: `${getLocalDate(new Date(shift.occurrence_start_at))}T00:00:00`,
    })) } : {}),
  };
}

export function recurrenceFormError(form: CalendarRecurrenceForm): string | null {
  if (form.recurrence_frequency === "none") return null;
  const rule = recurrenceFormRule(form);
  if (!Number.isFinite(new Date(rule.start_at).getTime())) return "Bitte ein Startdatum wählen.";
  if (!Number.isInteger(rule.recurrence_interval) || rule.recurrence_interval < 1 || rule.recurrence_interval > 365) {
    return "Bitte einen Abstand von 1 bis 365 in ganzen Zahlen eingeben.";
  }
  if (form.recurrence_frequency === "cycle" &&
      [rule.cycle_training_days, rule.cycle_rest_days].some((days) =>
        !Number.isInteger(days) || (days ?? 0) < 1 || (days ?? 0) > 31)) {
    return "Bitte Trainings- und Pausentage von 1 bis 31 in ganzen Zahlen eingeben.";
  }
  if (form.recurrence_until) {
    if (form.recurrence_until < form.date) return "Das Serienende darf nicht vor dem Startdatum liegen.";
    if (![...getRecurrenceStarts(rule, dateAtEndOfDay(form.recurrence_until), 1)].length) {
      return "Bis zum Serienende liegt kein passender Wochentag. Bitte das Datum oder die Wiederholung ändern.";
    }
  }
  return null;
}

export function recurrencePayload(form: CalendarRecurrenceForm) {
  const error = recurrenceFormError(form);
  if (error) throw new Error(error);
  return {
    recurrence_frequency: form.recurrence_frequency,
    recurrence_interval: form.recurrence_frequency === "none" || form.recurrence_frequency === "cycle"
      ? 1 : Number(form.recurrence_interval),
    recurrence_until: form.recurrence_frequency !== "none" && form.recurrence_until
      ? `${form.recurrence_until}T23:59:59` : null,
    ...(form.recurrence_frequency === "cycle" ? {
      cycle_training_days: Number(form.cycle_training_days ?? "2"),
      cycle_rest_days: Number(form.cycle_rest_days ?? "1"),
    } : {}),
  };
}

export function recurrenceDescription(form: CalendarRecurrenceForm) {
  const date = dateFromLocalValue(form.date);
  if (!Number.isFinite(date.getTime())) return "";
  const interval = Number(form.recurrence_interval);
  const every = `Alle ${interval} ${recurrenceUnit(form.recurrence_frequency)}`;
  const weekday = date.toLocaleDateString("de-DE", { weekday: "long" });
  switch (form.recurrence_frequency) {
    case "cycle": {
      const training = Number(form.cycle_training_days ?? "2");
      const rest = Number(form.cycle_rest_days ?? "1");
      return `${training} ${training === 1 ? "Tag Training" : "Tage Training"}, ${rest} ${rest === 1 ? "Tag Pause" : "Tage Pause"} – fortlaufend.`;
    }
    case "daily": return interval === 1 ? "Jeden Tag." : `${every}.`;
    case "weekly": return interval === 1 ? `Jede Woche am ${weekday}.` : `${every} am ${weekday}.`;
    case "weekdays": return `${interval === 1 ? "Jede Woche" : every} von Montag bis Freitag.`;
    case "weekends": return `${interval === 1 ? "Jede Woche" : every} am Samstag und Sonntag.`;
    case "monthly": return `${interval === 1 ? "Jeden Monat" : every} am ${date.getDate()}.`;
    case "yearly": return `${interval === 1 ? "Jedes Jahr" : every} am ${date.toLocaleDateString("de-DE", { day: "numeric", month: "long" })}.`;
    default: return "Einmaliger Termin.";
  }
}

function startOfDay(value: Date) {
  return dateFromLocalValue(getLocalDate(value));
}

function occurrenceEnd(event: CalendarEvent, start: Date) {
  const baseStart = new Date(event.start_at);
  const baseEnd = event.end_at ? new Date(event.end_at) : null;
  if (!baseEnd) {
    return event.all_day
      ? addDays(startOfDay(start), 1)
      : new Date(start.getTime() + 60 * 60 * 1000);
  }

  const dayCount = Math.round(
    (startOfDay(baseEnd).getTime() - startOfDay(baseStart).getTime()) /
      (24 * 60 * 60 * 1000),
  );
  const end = addDays(startOfDay(start), dayCount);
  if (event.all_day) {
    return addDays(end, 1);
  }
  end.setHours(
    baseEnd.getHours(), baseEnd.getMinutes(),
    baseEnd.getSeconds(), baseEnd.getMilliseconds(),
  );
  return end > start ? end : new Date(start.getTime() + 60 * 1000);
}

export function getCalendarTrainingPlanIds(event: Pick<CalendarEvent, "training_plan_id" | "training_plan_ids">): number[] {
  if (event.training_plan_ids?.length) return event.training_plan_ids;
  return event.training_plan_id == null ? [] : [event.training_plan_id];
}

function expandEvents(events: CalendarEvent[], rangeStart: Date, rangeEnd: Date) {
  const intervals: EventInterval[] = [];
  for (const event of events) {
    if (event.entry_type === "task") {
      continue;
    }
    const excludedStarts = new Set(
      (event.exclusions ?? []).map((item) => new Date(item.occurrence_start_at).getTime()),
    );
    const planIds = getCalendarTrainingPlanIds(event);
    const planNames = new Map(event.training_plans?.map((plan) => [plan.id, plan.name]));
    if (event.training_plan && !planNames.has(event.training_plan.id)) {
      planNames.set(event.training_plan.id, event.training_plan.name);
    }
    let slotIndex = 0;
    for (const start of getRecurrenceStarts(event, rangeEnd)) {
      // Rotation belongs to the original slot, even if a pause shifts it or a
      // range filter or calendar exclusion hides it.
      const trainingPlanId = planIds.length ? planIds[slotIndex % planIds.length] : null;
      slotIndex += 1;
      const end = occurrenceEnd(event, start);
      if (
        end > rangeStart &&
        !excludedStarts.has(start.getTime())
      ) {
        intervals.push({
          event,
          occurrenceStartAt: new Date(start),
          trainingPlanId,
          trainingPlanName: trainingPlanId === null ? null : planNames.get(trainingPlanId) ?? null,
          startAt: event.all_day ? startOfDay(start) : new Date(start),
          endAt: end,
        });
      }
    }
  }
  return intervals;
}

function subtractIntervals(target: EventInterval, blocked: Interval[]) {
  let remaining: Interval[] = [[target.startAt.getTime(), target.endAt.getTime()]];
  for (const [blockedStart, blockedEnd] of blocked) {
    const next: Interval[] = [];
    for (const [start, end] of remaining) {
      if (blockedStart >= end || blockedEnd <= start) {
        next.push([start, end]);
        continue;
      }
      if (blockedStart > start) {
        next.push([start, blockedStart]);
      }
      if (blockedEnd < end) {
        next.push([blockedEnd, end]);
      }
    }
    remaining = next;
    if (!remaining.length) {
      break;
    }
  }
  return remaining;
}

export function getCalendarOccurrences(
  events: CalendarEvent[],
  rangeStart: Date,
  rangeEnd: Date,
  groups: CalendarGroup[] = [],
) {
  const intervals = expandEvents(events, rangeStart, rangeEnd);
  const groupById = new Map(groups.map((group) => [group.id, group]));
  const blockedByGroup = new Map<number, EventInterval[]>();

  // Use all source occurrences before visibility filters, without changing stored events.
  for (const source of intervals) {
    const group = groupById.get(source.event.group_id ?? -1) ?? source.event.group;
    for (const groupId of group?.suppresses_group_ids ?? []) {
      if (groupId === source.event.group_id) {
        continue;
      }
      const blocked = blockedByGroup.get(groupId) ?? [];
      blocked.push(source);
      blockedByGroup.set(groupId, blocked);
    }
  }

  const occurrences: CalendarOccurrence[] = [];
  for (const target of intervals) {
    const blocked = (blockedByGroup.get(target.event.group_id ?? -1) ?? [])
      .filter((source) =>
        source.event.id !== target.event.id &&
        source.startAt < target.endAt && target.startAt < source.endAt,
      )
      .map((source): Interval => [source.startAt.getTime(), source.endAt.getTime()]);

    for (const [start, end] of subtractIntervals(target, blocked)) {
      let day = startOfDay(new Date(Math.max(start, rangeStart.getTime())));
      while (day.getTime() < end && day <= rangeEnd) {
        const nextDay = addDays(day, 1);
        const segmentStart = new Date(Math.max(start, day.getTime()));
        const segmentEnd = new Date(Math.min(end, nextDay.getTime()));
        const date = getLocalDate(day);
        const unchangedOpenEnd =
          !target.event.all_day && !target.event.end_at &&
          segmentStart.getTime() === target.startAt.getTime() &&
          segmentEnd.getTime() === target.endAt.getTime();
        occurrences.push({
          key: `${target.event.id}-${target.event.ics_occurrence_start_utc ?? target.occurrenceStartAt.toISOString()}-${segmentStart.toISOString()}`,
          date,
          event: target.event,
          occurrenceStartAt: target.occurrenceStartAt,
          trainingPlanId: target.trainingPlanId,
          trainingPlanName: target.trainingPlanName,
          allDay: target.event.all_day && start <= day.getTime() && end >= nextDay.getTime(),
          startAt: segmentStart,
          endAt: unchangedOpenEnd
            ? null
            : segmentEnd.getTime() === nextDay.getTime()
              ? dateAtEndOfDay(date)
              : segmentEnd,
        });
        day = nextDay;
      }
    }
  }

  return occurrences.sort((first, second) => first.startAt.getTime() - second.startAt.getTime());
}
