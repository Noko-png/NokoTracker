import { ArrowLeft, CalendarDays, CheckCircle2, Dumbbell, Pause, Undo2 } from "lucide-react";
import type { CalendarEvent, CalendarEventShift, CalendarGroup, TrainingPlan, TrainingSession } from "./api/client";
import { addDays, calendarShiftDays, canAdvanceTrainingOccurrence, dateFromLocalValue, getCalendarOccurrences, getCalendarTrainingPlanIds, getLocalDate, type CalendarOccurrence } from "./calendar";

export function isTrainingOccurrenceCompleted(occurrence: CalendarOccurrence, sessions: TrainingSession[]) {
  return sessions.some((session) => session.calendar_event_id === occurrence.event.id &&
    !!session.calendar_occurrence_start_at &&
    new Date(session.calendar_occurrence_start_at).getTime() === occurrence.occurrenceStartAt.getTime());
}

export type TrainingShiftDirection = NonNullable<CalendarEventShift["direction"]>;

type Actions = {
  busy: boolean;
  onStart: (occurrence: CalendarOccurrence) => void;
  onShift: (occurrence: CalendarOccurrence, direction: TrainingShiftDirection) => void;
};

export function TrainingOccurrenceActions({ occurrence, sessions, busy, onStart, onShift }: Actions & {
  occurrence: CalendarOccurrence;
  sessions: TrainingSession[];
}) {
  if (!occurrence.trainingPlanId) return null;
  if (isTrainingOccurrenceCompleted(occurrence, sessions)) {
    return <div className="training-occurrence-completed"><CheckCircle2 size={16} />Absolviert</div>;
  }
  const canShift = occurrence.event.recurrence_frequency === "cycle" && !occurrence.event.occurrences_deleted_from;
  const canAdvance = canShift && canAdvanceTrainingOccurrence(occurrence.event, occurrence.occurrenceStartAt);
  return <div className="training-occurrence-actions">
    <button className="button primary" disabled={busy} onClick={() => onStart(occurrence)} type="button">
      <Dumbbell size={16} />Training starten
    </button>
    {canShift && <>
      <button className="button secondary" disabled={busy || !canAdvance} onClick={() => onShift(occurrence, "advance")} type="button"
        title={canAdvance
          ? "Dieses Training und alle folgenden Einheiten um einen Tag vorverlegen"
          : "Der vorherige Tag dieser Trainingsserie ist bereits belegt"}>
        <ArrowLeft size={16} />1 Tag vorverlegen
      </button>
      <button className="button secondary" disabled={busy} onClick={() => onShift(occurrence, "delay")} type="button"
        title="Einen Pausentag einfügen und dieses sowie alle folgenden Trainings um einen Tag verschieben">
        <Pause size={16} />Skip / 1 Tag Pause
      </button>
    </>}
  </div>;
}

export function TrainingScheduleHistory({ events, busy, onUndo, selectedDate }: {
  events: CalendarEvent[];
  busy: boolean;
  onUndo: (eventId: number, shiftId: number) => void;
  selectedDate?: string;
}) {
  const changes = events.flatMap((event) => {
    const shifts = [...(event.shifts ?? [])].sort((first, second) => first.id - second.id);
    return shifts.map((shift, index) => {
      const advanced = shift.direction === "advance";
      const anchor = new Date(shift.occurrence_start_at);
      let date = advanced ? addDays(anchor, calendarShiftDays(shift)) : anchor;
      for (const later of shifts.slice(index + 1)) {
        if (date >= new Date(later.occurrence_start_at)) date = addDays(date, calendarShiftDays(later));
      }
      return { event, shift, date, advanced, canUndo: !event.occurrences_deleted_from && index === shifts.length - 1 };
    }).filter(({ date }) => !selectedDate || getLocalDate(date) === selectedDate).slice(-3);
  });
  if (!changes.length) return null;
  return <div className="training-pause-history" aria-live="polite">
    {changes.map(({ event, shift, date, advanced, canUndo }) => <div className="training-pause-row" key={shift.id}>
      {advanced ? <ArrowLeft size={16} /> : <Pause size={16} />}
      <span><strong>{advanced ? "Vorverlegung" : "Zusätzliche Pause"} · {event.title}</strong>
        <small>{date.toLocaleDateString("de-DE")} · Training und Folgeeinheiten um {shift.days} {shift.days === 1 ? "Tag" : "Tage"} {advanced ? "vorverlegt" : "verschoben"}</small>
      </span>
      {canUndo && <button className="button secondary" disabled={busy} onClick={() => onUndo(event.id, shift.id)} type="button">
        <Undo2 size={16} />Rückgängig
      </button>}
    </div>)}
  </div>;
}

export function TrainingSchedulePanel({ events, groups, plans, sessions, busy, onStart, onShift, onUndo, onSchedule }: Actions & {
  events: CalendarEvent[];
  groups: CalendarGroup[];
  plans: TrainingPlan[];
  sessions: TrainingSession[];
  onUndo: (eventId: number, shiftId: number) => void;
  onSchedule: (plan?: TrainingPlan) => void;
}) {
  const planIds = new Set(plans.map((plan) => plan.id));
  const linkedEvents = events.filter((event) => getCalendarTrainingPlanIds(event).some((id) => planIds.has(id)));
  const today = dateFromLocalValue(getLocalDate());
  const seen = new Set<string>();
  const upcoming = getCalendarOccurrences(events, today, addDays(today, 90), groups)
    .filter((occurrence) => {
      if (!occurrence.trainingPlanId || !planIds.has(occurrence.trainingPlanId) ||
          occurrence.date !== getLocalDate(occurrence.occurrenceStartAt) || isTrainingOccurrenceCompleted(occurrence, sessions)) return false;
      const key = `${occurrence.event.id}-${occurrence.occurrenceStartAt.getTime()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 4);
  return <section className="section training-schedule-panel">
    <div className="section-header">
      <div><p className="eyebrow">Dein Rhythmus</p><h2>Nächste Trainings</h2></div>
      <button className="button secondary" onClick={() => onSchedule(plans[0])} type="button">
        <CalendarDays size={16} />Trainingsserie planen
      </button>
    </div>
    <p className="training-schedule-hint">Du kannst ein Training auf einen freien Tag direkt davor vorverlegen. Die folgenden Einheiten rücken mit.</p>
    {upcoming.length ? <div className="training-upcoming-list">
      {upcoming.map((occurrence) => <article className="training-upcoming-item" key={occurrence.key}>
        <div><strong>{occurrence.event.title}</strong>
          <span>{occurrence.startAt.toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" })}
            {occurrence.allDay ? " · Ganztägig" : ` · ${occurrence.startAt.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}`}
            {occurrence.trainingPlanName && occurrence.trainingPlanName !== occurrence.event.title ? ` · ${occurrence.trainingPlanName}` : ""}</span>
        </div>
        <TrainingOccurrenceActions occurrence={occurrence} sessions={sessions} busy={busy} onStart={onStart} onShift={onShift} />
      </article>)}
    </div> : <p className="training-schedule-hint">Keine offenen Trainings in den nächsten 90 Tagen. Plane deine erste Serie im Kalender.</p>}
    <TrainingScheduleHistory events={linkedEvents} busy={busy} onUndo={onUndo} />
  </section>;
}
