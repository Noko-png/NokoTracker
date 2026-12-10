import type { ReactNode } from "react";

export type RecipeFilterValues = {
  tags: string[];
  totalMinutes: number | null;
  cookMinutes: number | null;
  minCalories: number;
  maxCalories: number | null;
};

type RecipeFiltersProps = {
  value: RecipeFilterValues;
  onChange: (value: RecipeFilterValues) => void;
  bounds: { totalMinutes: number; cookMinutes: number; calories: number };
  tags: string[];
  onReset: () => void;
  sortControl: ReactNode;
};

function FilterSlider({ name, label = name, value, min = 0, max, unit, unlimited = false, onChange }: {
  name: string;
  label?: string;
  value: number | null;
  min?: number;
  max: number;
  unit: string;
  unlimited?: boolean;
  onChange: (value: number | null) => void;
}) {
  const end = unlimited ? max + 1 : max;
  const formatted = value === null ? "Beliebig" : `${value.toLocaleString("de-DE")} ${unit}`;
  return (
    <label className="recipe-filter-slider">
      <span className="recipe-filter-slider-heading">
        <span>{label}</span>
        <strong aria-hidden="true">{formatted}</strong>
      </span>
      <input
        aria-label={name}
        aria-valuetext={formatted}
        min={min}
        max={end}
        onChange={(event) => {
          const next = event.target.valueAsNumber;
          onChange(unlimited && next === end ? null : next);
        }}
        type="range"
        value={value ?? end}
      />
    </label>
  );
}

export function RecipeFilters({ value, onChange, bounds, tags, onReset, sortControl }: RecipeFiltersProps) {
  const calorieMaximum = Math.max(bounds.calories, value.minCalories, value.maxCalories ?? 0);
  return (
    <div className="recipe-filter-row" role="group" aria-label="Gerichte filtern">
      <div className="recipe-filter-ranges">
        <FilterSlider
          name="Max. Zubereitungsdauer"
          value={value.totalMinutes}
          max={Math.max(bounds.totalMinutes, value.totalMinutes ?? 0)}
          unit="min"
          unlimited
          onChange={(totalMinutes) => onChange({ ...value, totalMinutes })}
        />
        <FilterSlider
          name="Max. Garzeit"
          value={value.cookMinutes}
          max={Math.max(bounds.cookMinutes, value.cookMinutes ?? 0)}
          unit="min"
          unlimited
          onChange={(cookMinutes) => onChange({ ...value, cookMinutes })}
        />
        <fieldset className="recipe-calorie-filter">
          <legend>Kalorien pro Portion</legend>
          <div className="recipe-calorie-ranges">
            <FilterSlider
              name="Minimale Kalorien pro Portion"
              label="Mindestens"
              value={value.minCalories}
              max={value.maxCalories ?? calorieMaximum}
              unit="kcal"
              onChange={(minCalories) => onChange({ ...value, minCalories: minCalories ?? 0 })}
            />
            <FilterSlider
              name="Maximale Kalorien pro Portion"
              label="Höchstens"
              value={value.maxCalories}
              min={value.minCalories}
              max={calorieMaximum}
              unit="kcal"
              unlimited
              onChange={(maxCalories) => onChange({ ...value, maxCalories })}
            />
          </div>
        </fieldset>
      </div>
      <div className="recipe-filter-footer">
        {tags.length > 0 && (
          <div className="recipe-tag-options" role="group" aria-label="Tags">
            {tags.map((tag) => {
              const selected = value.tags.includes(tag);
              return (
                <button
                  aria-pressed={selected}
                  className="button secondary"
                  key={tag}
                  onClick={() => onChange({
                    ...value,
                    tags: selected ? value.tags.filter((entry) => entry !== tag) : [...value.tags, tag],
                  })}
                  type="button"
                >
                  {tag}
                </button>
              );
            })}
          </div>
        )}
        {sortControl}
        <button className="button secondary recipe-filter-reset" onClick={onReset} type="button">
          Filter zurücksetzen
        </button>
      </div>
    </div>
  );
}
