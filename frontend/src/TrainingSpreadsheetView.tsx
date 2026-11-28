import { X } from "lucide-react";
import { Fragment, useMemo } from "react";
import type { TrainingSession } from "./api/client";
import { getLocalDate } from "./calendar";
import { buildTrainingSpreadsheet } from "./trainingSpreadsheet";

const dateFormat = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium" });
const numberFormat = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });

export function TrainingSpreadsheetView({ sessions, onRemoveSession }: {
  sessions: TrainingSession[];
  onRemoveSession: (id: number) => void;
}) {
  const sheet = useMemo(() => buildTrainingSpreadsheet(sessions), [sessions]);
  const valueColumns = sheet.sessions.length * 3;

  return (
    <div aria-label="Trainingsvergleich als Tabelle" className="training-spreadsheet-scroll" role="region" tabIndex={0}>
      <table aria-label="Übungen und Sätze pro Einheit" className="training-spreadsheet">
        <colgroup><col /></colgroup>
        {sheet.sessions.map((session) => <colgroup key={session.id} span={3} />)}
        <thead>
          <tr>
            <th className="training-sheet-label" rowSpan={2} scope="col">Übung / Satz</th>
            {sheet.sessions.map((session) => {
              const date = new Date(session.trained_at);
              const dateLabel = dateFormat.format(date);
              return (
                <th className="training-sheet-session" colSpan={3} key={session.id} scope="colgroup">
                  <div className="training-sheet-session-heading">
                    <strong>{session.plan.name}</strong>
                    <time dateTime={getLocalDate(date)}>{dateLabel}</time>
                    <button
                      aria-label={`${session.plan.name} vom ${dateLabel} aus Vergleich entfernen`}
                      className="icon-button compact"
                      onClick={() => onRemoveSession(session.id)}
                      title="Aus Vergleich entfernen"
                      type="button"
                    >
                      <X aria-hidden="true" size={14} />
                    </button>
                  </div>
                </th>
              );
            })}
          </tr>
          <tr>
            {sheet.sessions.map((session) => (
              <Fragment key={session.id}>
                <th className="training-sheet-number training-sheet-start" scope="col">kg</th>
                <th className="training-sheet-number" scope="col">Wdh.</th>
                <th className="training-sheet-number" scope="col" title="Gewicht in kg mal Wiederholungen">Volumen</th>
              </Fragment>
            ))}
          </tr>
        </thead>
        {sheet.sessions.some((session) => session.notes) && (
          <tbody>
            <tr className="training-sheet-note">
              <th className="training-sheet-label" scope="row">Einheitsnotiz</th>
              {sheet.sessions.map((session) => (
                <td className="training-sheet-start" colSpan={3} key={session.id}>{session.notes || "—"}</td>
              ))}
            </tr>
          </tbody>
        )}
        {sheet.exercises.map((exercise) => {
          const maxVolume = exercise.totals.reduce<number>((max, total) => Math.max(max, total ?? 0), 0);
          return (
            <tbody key={exercise.key}>
              <tr className="training-sheet-exercise">
                <th className="training-sheet-label" scope="rowgroup">{exercise.name}</th>
                <td colSpan={valueColumns} />
              </tr>
              {exercise.rows.map((row) => (
                <Fragment key={row.key}>
                  <tr className="training-sheet-set">
                    <th className="training-sheet-label" scope="row">Satz {row.setIndex}</th>
                    {row.cells.map((cell, index) => (
                      <Fragment key={sheet.sessions[index].id}>
                        <td className="training-sheet-number training-sheet-start">{cell ? numberFormat.format(cell.set.weight_kg) : "—"}</td>
                        <td className="training-sheet-number">{cell ? cell.set.reps : "—"}</td>
                        <td className="training-sheet-number">{cell ? numberFormat.format(cell.volume) : "—"}</td>
                      </Fragment>
                    ))}
                  </tr>
                  {row.cells.some((cell) => cell?.set.notes) && (
                    <tr className="training-sheet-note">
                      <th className="training-sheet-label" scope="row">Satznotiz</th>
                      {row.cells.map((cell, index) => (
                        <td className="training-sheet-start" colSpan={3} key={sheet.sessions[index].id}>{cell?.set.notes || "—"}</td>
                      ))}
                    </tr>
                  )}
                </Fragment>
              ))}
              <tr className="training-sheet-total">
                <th className="training-sheet-label" scope="row">Volumen gesamt</th>
                {exercise.totals.map((total, index) => (
                  <td className="training-sheet-start" colSpan={3} key={sheet.sessions[index].id}>
                    {total === null ? "—" : (
                      <div className="training-sheet-total-value">
                        <span>{numberFormat.format(total)}</span>
                        <span aria-hidden="true" className="training-sheet-volume-track">
                          <span style={{ width: `${maxVolume > 0 ? (total / maxVolume) * 100 : 0}%` }} />
                        </span>
                      </div>
                    )}
                  </td>
                ))}
              </tr>
            </tbody>
          );
        })}
      </table>
    </div>
  );
}
