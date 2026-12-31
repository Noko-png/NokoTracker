import { useEffect, useState } from "react";
import { getEnergyBalance, updateUser, type EnergyBalance, type User } from "./api/client";
import { addDays, dateFromLocalValue, getLocalDate } from "./calendar";
import { WeightHistoryCard } from "./WeightHistoryCard";
import "./nutrition-test.css";

const dayMs = 86_400_000;
const number = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });
const integer = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium" });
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

export function NutritionTestCards({ profile, onSaved }: { profile: User; onSaved: () => Promise<void> }) {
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
    getEnergyBalance(profile.id, today, 0, controller.signal).then((result) => {
      if (!controller.signal.aborted) setBalance(result);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setLoadError(error instanceof Error ? error.message : "Die Berechnung konnte nicht geladen werden.");
      }
    });
    return () => controller.abort();
  }, [profile, today]);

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
          <div><dt>Ø Aufnahme je erfasstem Tag</dt><dd>{kcal(balance.intake_kcal)}</dd></div>
          <div><dt>Geschätzter Verbrauch pro Tag</dt><dd>{kcal(expenditure)}</dd></div>
          <div><dt>Geschätzte Bilanz pro Tag</dt><dd>{balanceLabel(actualBalance)}</dd></div>
          <div><dt>Aktuelles Trendgewicht</dt><dd>{trend === null ? "–" : `${number.format(trend)} kg`}</dd></div>
          <div><dt>Für das Ziel nötig pro Tag</dt><dd>{balanceLabel(goalBalance)}</dd></div>
          <div><dt>Vorgeschlagene Aufnahme pro Tag</dt><dd>{kcal(targetCalories)}</dd></div>
        </dl>
        {expenditure !== null && balance.start_trend_day && balance.current_trend_day && <p className="nutrition-test-muted">Trendgewichte vom {formatDate(balance.start_trend_day)} und {formatDate(balance.current_trend_day)} als Grundlage der Verbrauchsschätzung.</p>}
        {balance.nutrition_days === 0 && <p className="nutrition-test-muted">Für eine Verbrauchsschätzung braucht es mindestens einen erfassten Ernährungstag im Zeitraum.</p>}
        {balance.nutrition_days > 0 && expenditure === null && <p className="nutrition-test-muted">
          {balance.start_trend_kg === null || trend === null || balance.start_trend_day === balance.current_trend_day
            ? "Für die Verbrauchsschätzung werden zwei Trendgewichte an unterschiedlichen Tagen benötigt."
            : "Aus diesen Daten ergibt sich kein positiver Energieverbrauch."}
        </p>}
        {goalBalance !== null && expenditure !== null && targetCalories === null && <p className="nutrition-test-muted">Mit diesem Ziel und Datum ergibt sich kein positives Kalorienziel.</p>}
        {targetCalories !== null && <p className="nutrition-test-muted">
          Protein {number.format(targetCalories * profile.protein_percent / 400)} g · KH {number.format(targetCalories * profile.carbs_percent / 400)} g · Fett {number.format(targetCalories * profile.fat_percent / 900)} g
        </p>}
        <button className="button primary" disabled={!saveAllowed || targetCalories === null || Boolean(loadError)} onClick={() => void saveGoal(true)} type="button">In Einstellungen übernehmen</button>
      </>}
      {saveError && <p className="notice error" role="alert">{saveError}</p>}
      {message && <p role="status">{message}</p>}
    </section>

    <WeightHistoryCard history={balance?.history} />
  </>;
}
