import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Minus, Plus } from "lucide-react";
import type { WeightHistoryDay } from "./api/client";

type Range = { start: number; end: number };
type Point = { x: number; y: number };
const dayMs = 86_400_000;
const leftInset = 10;
const rightInset = 48;
const number = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });
const changeNumber = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2, signDisplay: "exceptZero" });
const dateFormat = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeZone: "UTC" });
const tickFormat = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "short", timeZone: "UTC" });
const presets = [{ days: 7, label: "1 W" }, { days: 30, label: "1 M" }, { days: 90, label: "3 M" },
  { days: 183, label: "6 M" }, { days: 365, label: "1 J" }, { days: 0, label: "Alle" }];
const series = [
  { key: "weight_kg", color: "--scale-series", width: 1.5 },
  { key: "trend_kg", color: "--trend-series", width: 2.5 },
] as const;

const dateAt = (day: number) => new Date(Math.round(day) * dayMs);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function visibleRange(view: Range | number, domain: Range): Range {
  const size = domain.end - domain.start;
  const requested = typeof view === "number" ? (view === 0 ? size : view - 1) : view.end - view.start;
  const length = clamp(requested, Math.min(6, size), size);
  const start = clamp(typeof view === "number" ? domain.end - length : view.start, domain.start, domain.end - length);
  return { start, end: start + length };
}

function drawWeightHistory(
  canvas: HTMLCanvasElement,
  history: (WeightHistoryDay & { index: number })[],
  range: Range,
) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const { width, height } = canvas.getBoundingClientRect();
  const right = width - rightInset;
  const top = 14;
  const bottom = height - 31;
  if (right <= leftInset || bottom <= top) return;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.scale(ratio, ratio);
  const style = getComputedStyle(canvas);
  const color = (key: string) => style.getPropertyValue(key).trim();
  const span = range.end - range.start;
  const x = (index: number) => span ? leftInset + (index - range.start) / span * (right - leftInset) : (leftInset + right) / 2;
  context.font = "12px sans-serif";
  context.fillStyle = color("--muted");
  context.textBaseline = "middle";

  const weights = history.flatMap(({ weight_kg, trend_kg }) =>
    [weight_kg, trend_kg].filter((value): value is number => value !== null),
  );
  if (weights.length > 0) {
    let min = Infinity;
    let max = -Infinity;
    for (const weight of weights) {
      min = Math.min(min, weight);
      max = Math.max(max, weight);
    }
    const rawStep = Math.max(0.25, (max - min) / 4);
    const magnitude = 10 ** Math.floor(Math.log10(rawStep));
    const step = ([1, 2, 2.5, 5, 10].find((multiple) => multiple * magnitude >= rawStep) ?? 10) * magnitude;
    const lowTick = Math.floor((min - step * 0.3) / step);
    const highTick = Math.ceil((max + step * 0.3) / step);
    const tickCount = Math.max(1, highTick - lowTick);
    const y = (weight: number) => bottom - (weight / step - lowTick) / tickCount * (bottom - top);

    context.strokeStyle = color("--line");
    context.textAlign = "left";
    context.setLineDash([5, 4]);
    for (let index = 0; index <= Math.min(8, tickCount); index++) {
      const tick = lowTick + index;
      const level = y(tick * step);
      context.beginPath();
      context.moveTo(leftInset, level);
      context.lineTo(right, level);
      context.stroke();
      context.fillText(number.format(tick * step), right + 7, level);
    }
    context.setLineDash([]);

    for (const item of series) {
      context.strokeStyle = context.fillStyle = color(item.color);
      context.lineWidth = item.width;
      context.lineJoin = "round";
      context.beginPath();
      let previous: number | null = null;
      for (const row of history) {
        const weight = row[item.key];
        if (weight === null) continue;
        if (previous === null || row.index - previous > 7) context.moveTo(x(row.index), y(weight));
        else context.lineTo(x(row.index), y(weight));
        previous = row.index;
      }
      context.stroke();
      for (const row of history) {
        const weight = row[item.key];
        if (weight === null) continue;
        context.beginPath();
        context.arc(x(row.index), y(weight), span <= 31 ? 2.4 : 1.4, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  context.fillStyle = color("--muted");
  const intervals = span < 1 ? 0 : Math.max(1, Math.min(Math.floor(span), Math.floor((right - leftInset) / 84)));
  for (let tick = 0; tick <= intervals; tick++) {
    const day = range.start + (intervals ? span * tick / intervals : 0);
    context.textAlign = intervals === 0 ? "center" : tick === 0 ? "left" : tick === intervals ? "right" : "center";
    context.fillText(tickFormat.format(dateAt(day)), x(day), bottom + 17);
  }
}

function WeightTimeline({ history }: { history: WeightHistoryDay[] }) {
  const [view, setView] = useState<Range | number>(90);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const indexedHistory = useMemo(() => history.map((row) => ({ ...row, index: Date.parse(row.day) / dayMs })), [history]);
  const first = indexedHistory[0].index;
  const last = indexedHistory[indexedHistory.length - 1].index;
  const range = visibleRange(view, { start: first, end: last });
  const start = Math.ceil(range.start - 1e-8);
  const end = Math.floor(range.end + 1e-8);
  const visible = useMemo(() => indexedHistory.filter((row) => row.index >= start && row.index <= end), [indexedHistory, start, end]);
  const trends = visible.flatMap((row) => row.trend_kg === null ? [] : [row.trend_kg]);
  const readings = trends.length ? trends : visible.flatMap((row) => row.weight_kg === null ? [] : [row.weight_kg]);
  const average = readings.length ? readings.reduce((total, weight) => total + weight, 0) / readings.length : null;
  const difference = readings.length > 1 ? readings[readings.length - 1] - readings[0] : null;

  const changeView = useCallback((factor: number, fromAnchor: number, toAnchor = fromAnchor) => {
    const domain = { start: first, end: last };
    const extent = last - first;
    if (!extent) return;
    setView((previous) => {
      const current = visibleRange(previous, domain);
      const oldLength = current.end - current.start;
      const length = clamp(oldLength * factor, Math.min(6, extent), extent);
      const from = current.start + oldLength * fromAnchor - length * toAnchor;
      const next = visibleRange({ start: from, end: from + length }, domain);
      return next.start === current.start && next.end === current.end ? previous : next;
    });
  }, [first, last]);

  function anchorAt(canvas: HTMLCanvasElement, clientX: number) {
    const bounds = canvas.getBoundingClientRect();
    return clamp((clientX - bounds.left - leftInset) / Math.max(1, bounds.width - leftInset - rightInset), 0, 1);
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    function zoomWithWheel(event: WheelEvent) {
      if (!canvas || first === last || !event.deltaY) return;
      event.preventDefault();
      const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1);
      changeView(Math.exp(clamp(pixels, -300, 300) / 375), anchorAt(canvas, event.clientX));
    }
    canvas.addEventListener("wheel", zoomWithWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", zoomWithWheel);
  }, [changeView, first, last]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const draw = () => drawWeightHistory(canvas, visible, { start: range.start, end: range.end });
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [visible, range.start, range.end]);

  function startPointer(event: PointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0 || pointers.current.size >= 2) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function movePointer(event: PointerEvent<HTMLCanvasElement>) {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const next = { x: event.clientX, y: event.clientY };
    pointers.current.set(event.pointerId, next);
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
    if (!other) {
      if (next.x !== previous.x) {
        const bounds = event.currentTarget.getBoundingClientRect();
        const shift = (next.x - previous.x) / Math.max(1, bounds.width - leftInset - rightInset);
        changeView(1, 0, shift);
      }
      return;
    }
    const oldDistance = Math.hypot(previous.x - other.x, previous.y - other.y);
    const distance = Math.hypot(next.x - other.x, next.y - other.y);
    if (oldDistance < 5 || distance < 5) return;
    changeView(oldDistance / distance, anchorAt(event.currentTarget, (previous.x + other.x) / 2),
      anchorAt(event.currentTarget, (next.x + other.x) / 2));
  }

  const endPointer = (event: PointerEvent<HTMLCanvasElement>) => { pointers.current.delete(event.pointerId); };
  const atMinimum = range.end - range.start <= Math.min(6, last - first);
  const atMaximum = range.end - range.start >= last - first;
  const dateLabel = start === end
    ? dateFormat.format(dateAt(start))
    : `${dateFormat.format(dateAt(start))} – ${dateFormat.format(dateAt(end))}`;

  return <>
    <dl className="nutrition-weight-summary">
      <div><dt>{trends.length ? "Ø Trendgewicht" : "Ø Waagengewicht"}</dt><dd>{average === null ? "–" : `${number.format(average)} kg`}</dd></div>
      <div><dt>{trends.length ? "Trendänderung" : "Gewichtsänderung"}</dt><dd>{difference === null ? "–" : `${changeNumber.format(difference)} kg`}</dd></div>
    </dl>
    <p className="nutrition-test-muted nutrition-weight-range">{dateLabel}</p>
    <div className="nutrition-weight-chart">
      <div className="nutrition-weight-legend">
        <span className="scale">Waagengewicht (kg)</span><span className="trend">Trendgewicht (kg)</span>
      </div>
      <canvas aria-label="Verlauf von Waagengewicht und Trendgewicht in Kilogramm" role="img" ref={canvasRef}
        onPointerDown={startPointer} onPointerMove={movePointer}
        onPointerUp={endPointer} onPointerCancel={endPointer} onLostPointerCapture={endPointer} />
      {visible.length === 0 && <p className="nutrition-test-muted">Keine Messwerte im sichtbaren Zeitraum.</p>}
    </div>
    <div className="nutrition-weight-toolbar">
      <div className="nutrition-weight-presets" role="group" aria-label="Zeitraum">
        {presets.map(({ days, label }) => <button key={days} className="button secondary" type="button"
          aria-pressed={view === days} onClick={() => setView(days)}>{label}</button>)}
      </div>
      <div className="nutrition-weight-controls" role="group" aria-label="Zeitstrahl zoomen">
        <button className="button secondary" aria-label="Zeitraum erweitern" disabled={atMaximum} onClick={() => changeView(1.5, 0.5)} type="button"><Minus size={17} /></button>
        <button className="button secondary" aria-label="Zeitraum verkleinern" disabled={atMinimum} onClick={() => changeView(0.65, 0.5)} type="button"><Plus size={17} /></button>
      </div>
    </div>
    {visible.length > 0 && <div className="nutrition-weight-list" tabIndex={0} role="region" aria-label="Gewichtstabelle">
      <table>
        <thead><tr><th>Datum</th><th>Waage (kg)</th><th>Trend (kg)</th><th>Trendquelle</th></tr></thead>
        <tbody>{[...visible].reverse().map((row) => <tr key={row.day}>
          <td>{dateFormat.format(dateAt(row.index))}</td>
          <td>{row.weight_kg === null ? "–" : number.format(row.weight_kg)}</td>
          <td>{row.trend_kg === null ? "–" : number.format(row.trend_kg)}</td>
          <td>{row.trend_source === "imported" ? "Importiert" : row.trend_source === "calculated" ? "7-Tage-Mittel" : "–"}</td>
        </tr>)}</tbody>
      </table>
    </div>}
  </>;
}

export function WeightHistoryCard({ history }: { history: WeightHistoryDay[] | undefined }) {
  return <section className="section nutrition-test-card">
    <h2>Gewicht und Trendgewicht</h2>
    {history && (history.length > 0
      ? <WeightTimeline history={history} />
      : <p className="nutrition-test-muted">Es gibt noch keine Gewichtsdaten.</p>)}
  </section>;
}
