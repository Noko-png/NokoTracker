import { useRef, type KeyboardEvent, type PointerEvent } from "react";

type CalorieRange = [number, number];
type Bound = "min" | "max";
type Drag = {
  pointerId: number;
  mode: Bound | "range";
  anchor: number;
  offset: number;
  track: DOMRect;
};

const maximumCalories = 1000;
const calorieTicks = [0, 200, 400, 600, 800, maximumCalories];

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function formatCalories(value: number) {
  return value.toLocaleString("de-DE");
}

function positionOnTrack(clientX: number, track: DOMRect) {
  return Math.round((clientX - track.left) / Math.max(1, track.width) * maximumCalories);
}

function trackPercent(position: number) {
  return `${position * 100 / maximumCalories}%`;
}

function keyboardPosition(event: KeyboardEvent<HTMLButtonElement>, value: number, min: number, max: number) {
  const step = event.shiftKey ? 10 : 1;
  switch (event.key) {
    case "ArrowUp":
    case "ArrowRight":
      return clamp(value + step, min, max);
    case "ArrowDown":
    case "ArrowLeft":
      return clamp(value - step, min, max);
    case "PageUp":
      return clamp(value + 100, min, max);
    case "PageDown":
      return clamp(value - 100, min, max);
    case "Home":
      return min;
    case "End":
      return max;
    default:
      return null;
  }
}

export function RecipeCalorieRange({ value, onChange }: {
  value: CalorieRange | null;
  onChange: (value: CalorieRange) => void;
}) {
  const [min, max] = value ?? [0, maximumCalories];
  const drag = useRef<Drag | null>(null);

  function updateRange(nextMin: number, nextMax: number) {
    if (value?.[0] !== nextMin || value?.[1] !== nextMax) {
      onChange([nextMin, nextMax]);
    }
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || drag.current) return;
    const track = event.currentTarget.getBoundingClientRect();
    const position = positionOnTrack(event.clientX, track);
    const onThumb = event.target instanceof Element && Boolean(event.target.closest(".recipe-calorie-thumb"));
    if (onThumb) {
      const nearest = Math.abs(position - min) < Math.abs(position - max);
      const bound = nearest || (min === max && position < min) ? "min" : "max";
      const anchor = bound === "min" ? max : min;
      const offset = (bound === "min" ? min : max) - position;
      drag.current = { pointerId: event.pointerId, mode: min === max ? "range" : bound, anchor, offset, track };
      event.currentTarget.querySelector<HTMLButtonElement>(`[data-bound="${bound}"]`)?.focus({ preventScroll: true });
    } else {
      const anchor = clamp(position, 0, maximumCalories);
      drag.current = { pointerId: event.pointerId, mode: "range", anchor, offset: 0, track };
      updateRange(anchor, anchor);
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const position = clamp(positionOnTrack(event.clientX, current.track) + current.offset, 0, maximumCalories);
    if (current.mode === "min") {
      updateRange(Math.min(position, current.anchor), current.anchor);
    } else if (current.mode === "max") {
      updateRange(current.anchor, Math.max(position, current.anchor));
    } else {
      updateRange(Math.min(position, current.anchor), Math.max(position, current.anchor));
    }
  }

  function clearDrag(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId === event.pointerId) drag.current = null;
  }

  function handleKey(event: KeyboardEvent<HTMLButtonElement>, bound: Bound) {
    const next = bound === "min"
      ? keyboardPosition(event, min, 0, max)
      : keyboardPosition(event, max, min, maximumCalories);
    if (next === null) return;
    event.preventDefault();
    updateRange(bound === "min" ? next : min, bound === "max" ? next : max);
  }

  return (
    <div className="recipe-calorie-range" role="group" aria-label="Kalorien pro Portion">
      <div className="recipe-calorie-heading">
        <span>Kalorien pro Portion</span>
        <strong className="recipe-calorie-value">
          {value === null ? "Alle" : `${formatCalories(min)}–${formatCalories(max)} kcal`}
        </strong>
      </div>
      <div
        className="recipe-calorie-track"
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={(event) => {
          moveDrag(event);
          clearDrag(event);
        }}
        onPointerCancel={clearDrag}
        onLostPointerCapture={clearDrag}
      >
        {calorieTicks.map((tick) => (
          <span
            aria-hidden="true"
            className="recipe-calorie-tick"
            key={tick}
            style={{ left: trackPercent(tick) }}
          >
            <span>{formatCalories(tick)}</span>
          </span>
        ))}
        <div
          aria-hidden="true"
          className="recipe-calorie-fill"
          style={{ left: trackPercent(min), right: trackPercent(maximumCalories - max) }}
        />
        <button
          aria-label="Minimale Kalorien pro Portion"
          aria-valuemin={0}
          aria-valuemax={max}
          aria-valuenow={min}
          aria-valuetext={`${formatCalories(min)} kcal`}
          className="recipe-calorie-thumb"
          data-bound="min"
          onKeyDown={(event) => handleKey(event, "min")}
          role="slider"
          style={{ left: trackPercent(min) }}
          type="button"
        />
        <button
          aria-label="Maximale Kalorien pro Portion"
          aria-valuemin={min}
          aria-valuemax={maximumCalories}
          aria-valuenow={max}
          aria-valuetext={`${formatCalories(max)} kcal`}
          className="recipe-calorie-thumb"
          data-bound="max"
          onKeyDown={(event) => handleKey(event, "max")}
          role="slider"
          style={{ left: trackPercent(max) }}
          type="button"
        />
      </div>
    </div>
  );
}
