import { useEffect, useRef, useState } from "react";
import { getEnergyBalance, updateUser, type EnergyBalance, type User, type WeightHistoryDay } from "./api/client";
import { addDays, dateFromLocalValue, getLocalDate } from "./calendar";
import "./nutrition-test.css";

const dayMs = 86_400_000;
const number = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });
const integer = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium" });
const shortDate = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "numeric" });
const formatDate = (value: string) => dateFormat.format(dateFromLocalValue(value));

function kcal(value: number | null) {
  return value === null ? "–" : `${integer.format(value)} kcal`;
}

function balanceLabel(value: number | null) {
  if (value === null) return "–";
  const rounded = Math.round(value);
  if (rounded === 0) return "Ausgeglichen";
  return `${kcal(Math.abs(rounded))} ${rounded < 0 ? "Defizit" : "Überschuss"}`;
}

function WeightChart({ history }: { history: WeightHistoryDay[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || !history.length) return;
    const points = history.flatMap(({ weight_kg, trend_kg }) =>
      [weight_kg, trend_kg].filter((value): value is number => value !== null),
    );
    const min = Math.min(...points) - 0.3;
    const max = Math.max(...points) + 0.3;
    const first = Date.parse(history[0].day);
    const last = Date.parse(history[history.length - 1].day);

    function draw() {
      if (!canvas || !context) return;
      const { width, height } = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      context.scale(ratio, ratio);
      const style = getComputedStyle(canvas);
      const left = 51, top = 14, right = width - 18, bottom = height - 31;
      const x = (day: string) => first === last ? (left + right) / 2 : left + (Date.parse(day) - first) / (last - first) * (right - left);
      const y = (weight: number) => bottom - (weight - min) / (max - min) * (bottom - top);

      context.font = "12px sans-serif";
      context.fillStyle = style.getPropertyValue("--muted").trim();
      context.strokeStyle = style.getPropertyValue("--line").trim();
      context.textAlign = "right";
      context.textBaseline = "middle";
      for (let tick = 0; tick <= 4; tick++) {
        const weight = min + (max - min) * tick / 4;
        const level = y(weight);
        context.beginPath();
        context.moveTo(left, level);
        context.lineTo(right, level);
        context.stroke();
        context.fillText(number.format(weight), left - 7, level);
      }
      context.textAlign = "left";
      context.fillText(shortDate.format(dateFromLocalValue(history[0].day)), left, bottom + 17);
      if (first !== last) {
        context.textAlign = "right";
        context.fillText(shortDate.format(dateFromLocalValue(history[history.length - 1].day)), right, bottom + 17);
      }

      for (const [field, color, lineWidth] of [
        ["weight_kg", "--scale-series", 1.5], ["trend_kg", "--trend-series", 2.5],
      ] as const) {
        context.strokeStyle = context.fillStyle = style.getPropertyValue(color).trim();
        context.lineWidth = lineWidth;
        context.beginPath();
        let previous: number | null = null;
        for (const row of history) {
          const value = row[field];
          if (value === null) continue;
          const date = Date.parse(row.day);
          if (previous === null || date - previous > 7 * dayMs) context.moveTo(x(row.day), y(value));
          else context.lineTo(x(row.day), y(value));
          previous = date;
        }
        context.stroke();
        for (const row of history) {
          const value = row[field];
          if (value === null) continue;
          context.beginPath();
          context.arc(x(row.day), y(value), field === "weight_kg" ? 2.5 : 1.7, 0, Math.PI * 2);
          context.fill();
        }
      }
    }

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [history]);

  return <canvas aria-label="Verlauf von Waagengewicht und Trendgewicht in Kilogramm" role="img" ref={canvasRef} />;
}

export function NutritionTestCards({ profile, onSaved }: { profile: User; onSaved: () => Promise<void> }) {
  const [historyDays, setHistoryDays] = useState(90);
  const [balance, setBalance] = useState<EnergyBalance | null>(null);
  const [loadError, setLoadError] = useState("");
  const [goalWeight, setGoalWeight] = useState(String(profile.target_weight_kg ?? ""));
  const [goalDate, setGoalDate] = useState(profile.target_weight_date ?? "");
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [message, setMessage] = useState("");
  const today = getLocalDate();
  const tomorrow = getLocalDate(addDays(dateFromLocalValue(today), 1));

  useEffect(() => {
    const controller = new AbortController();
    setLoadError("");
    getEnergyBalance(profile.id, today, historyDays, controller.signal).then((result) => {
      if (!controller.signal.aborted) setBalance(result);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setLoadError(error instanceof Error ? error.message : "Die Berechnung konnte nicht geladen werden.");
      }
    });
    return () => controller.abort();
  }, [profile, today, historyDays]);

  const targetWeight = Number(goalWeight);
  const goalValid = Number.isFinite(targetWeight) && targetWeight > 0 && goalDate >= tomorrow
    && Number.isFinite(Date.parse(goalDate));
  const daysToGoal = (Date.parse(goalDate) - Date.parse(today)) / dayMs;
  const trend = balance?.current_trend_kg ?? null;
  const expenditure = balance?.expenditure_kcal ?? null;
  const goalBalance = goalValid && trend !== null && balance
    ? (targetWeight - trend) * balance.kcal_per_kg / daysToGoal
    : null;
  const actualBalance = expenditure !== null && balance?.intake_kcal != null ? balance.intake_kcal - expenditure : null;
  const projectedCalories = expenditure !== null && goalBalance !== null ? Math.round(expenditure + goalBalance) : 0;
  const targetCalories = projectedCalories > 0 && Number.isFinite(projectedCalories) ? projectedCalories : null;
  const saveAllowed = goalValid && !busy;

  async function saveGoal(apply: boolean) {
    if (!saveAllowed || (apply && (targetCalories === null || loadError))) return;
    setBusy(true);
    setSaveError("");
    setMessage("");
    try {
      await updateUser(profile.id, {
        target_weight_kg: targetWeight,
        target_weight_date: goalDate,
        ...(apply && targetCalories !== null ? { daily_calories: targetCalories } : {}),
      });
      setMessage(apply ? "Kalorien- und Makroziele übernommen." : "Gewichtsziel gespeichert.");
      await onSaved();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Das Ziel konnte nicht gespeichert werden.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <section className="section nutrition-test-card">
      <h2>Dynamisches Kalorienziel</h2>
      <form className="nutrition-test-goal" onSubmit={(event) => { event.preventDefault(); void saveGoal(false); }}>
        <label><span>Zielgewicht (kg)</span>
          <input type="number" min="0.01" step="any" required value={goalWeight} onChange={(event) => { setGoalWeight(event.target.value); setMessage(""); }} />
        </label>
        <label><span>Zieldatum</span>
          <input type="date" min={tomorrow} required value={goalDate} onChange={(event) => { setGoalDate(event.target.value); setMessage(""); }} />
        </label>
        <button className="button secondary" disabled={!saveAllowed} type="submit">Ziel speichern</button>
      </form>

      {loadError && <p className="notice error" role="alert">{loadError}</p>}
      {!balance && !loadError && <p role="status">Berechnung wird geladen …</p>}
      {balance && <>
        <p className="nutrition-test-muted">7 abgeschlossene Tage vom {formatDate(balance.start_day)} bis {formatDate(getLocalDate(addDays(dateFromLocalValue(balance.as_of), -1)))} · {balance.nutrition_days}/7 Kalorientage erfasst</p>
        <dl className="nutrition-test-stats">
          <div><dt>Ø Aufnahme pro Tag</dt><dd>{kcal(balance.intake_kcal)}</dd></div>
          <div><dt>Geschätzter Verbrauch pro Tag</dt><dd>{kcal(expenditure)}</dd></div>
          <div><dt>Geschätzte Bilanz pro Tag</dt><dd>{balanceLabel(actualBalance)}</dd></div>
          <div><dt>Aktuelles Trendgewicht</dt><dd>{trend === null ? "–" : `${number.format(trend)} kg`}</dd></div>
          <div><dt>Für das Ziel nötig pro Tag</dt><dd>{balanceLabel(goalBalance)}</dd></div>
          <div><dt>Vorgeschlagene Aufnahme pro Tag</dt><dd>{kcal(targetCalories)}</dd></div>
        </dl>
        {expenditure === null && <p className="nutrition-test-muted">Für eine Verbrauchsschätzung braucht es sieben Tage mit erfassten Kalorien und Trendgewicht am Anfang und Ende des Zeitraums.</p>}
        {goalBalance !== null && expenditure !== null && targetCalories === null && <p className="nutrition-test-muted">Mit diesem Ziel und Datum ergibt sich kein positives Kalorienziel.</p>}
        {targetCalories !== null && <p className="nutrition-test-muted">
          Protein {number.format(targetCalories * profile.protein_percent / 400)} g · KH {number.format(targetCalories * profile.carbs_percent / 400)} g · Fett {number.format(targetCalories * profile.fat_percent / 900)} g
        </p>}
        <button className="button primary" disabled={!saveAllowed || targetCalories === null || Boolean(loadError)} onClick={() => void saveGoal(true)} type="button">In Einstellungen übernehmen</button>
      </>}
      {saveError && <p className="notice error" role="alert">{saveError}</p>}
      {message && <p role="status">{message}</p>}
    </section>

    <section className="section nutrition-test-card">
      <div className="section-header">
        <h2>Gewicht und Trendgewicht</h2>
        <label className="compact-field"><span>Zeitraum</span>
          <select value={historyDays} onChange={(event) => setHistoryDays(Number(event.target.value))}>
            <option value={30}>30 Tage</option><option value={90}>90 Tage</option><option value={366}>1 Jahr</option><option value={1096}>3 Jahre</option>
          </select>
        </label>
      </div>
      {balance && balance.history.length > 0 ? <>
        <div className="nutrition-weight-chart">
          <div className="nutrition-weight-legend">
            <span className="scale">Waagengewicht (kg)</span><span className="trend">Trendgewicht (kg)</span>
          </div>
          <WeightChart history={balance.history} />
        </div>
        <div className="nutrition-weight-list" tabIndex={0} role="region" aria-label="Gewichtstabelle">
          <table>
            <thead><tr><th>Datum</th><th>Waage (kg)</th><th>Trend (kg)</th><th>Trendquelle</th></tr></thead>
            <tbody>{[...balance.history].reverse().map((row) => <tr key={row.day}>
              <td>{formatDate(row.day)}</td>
              <td>{row.weight_kg === null ? "–" : number.format(row.weight_kg)}</td>
              <td>{row.trend_kg === null ? "–" : number.format(row.trend_kg)}</td>
              <td>{row.trend_source === "imported" ? "Importiert" : row.trend_source === "calculated" ? "7-Tage-Mittel" : "–"}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </> : balance && <p className="nutrition-test-muted">In diesem Zeitraum gibt es keine Gewichtsdaten.</p>}
    </section>
  </>;
}
