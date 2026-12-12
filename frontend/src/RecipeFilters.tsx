import type { ReactNode } from "react";
import { RecipeCalorieRange } from "./RecipeCalorieRange";

export type RecipeFilterValues = {
  tags: string[];
  totalMinutes: number | null;
  prepMinutes: number | null;
  calories: [number, number] | null;
};

type RecipeFiltersProps = {
  value: RecipeFilterValues;
  onChange: (value: RecipeFilterValues) => void;
  bounds: { totalMinutes: number; prepMinutes: number };
  tags: string[];
  onReset: () => void;
  sortControl: ReactNode;
};

function FilterSlider({ name, value, max, onChange }: {
  name: string;
  value: number | null;
  max: number;
  onChange: (value: number | null) => void;
}) {
  const end = Math.max(max, value ?? 0) + 1;
  const formatted = value === null ? "Beliebig" : `${value.toLocaleString("de-DE")} min`;
  return (
    <label className="recipe-filter-slider">
      <span className="recipe-filter-slider-heading">
        <span>{name}</span>
        <strong aria-hidden="true">{formatted}</strong>
      </span>
      <input
        aria-label={name}
        aria-valuetext={formatted}
        min={0}
        max={end}
        onChange={(event) => {
          const next = event.target.valueAsNumber;
          onChange(next === end ? null : next);
        }}
        type="range"
        value={value ?? end}
      />
    </label>
  );
}

export function RecipeFilters({ value, onChange, bounds, tags, onReset, sortControl }: RecipeFiltersProps) {
  return (
    <div className="recipe-filter-row" role="group" aria-label="Gerichte filtern">
      <div className="recipe-filter-ranges">
        <FilterSlider
          name="Max. Vorbereitungszeit"
          value={value.prepMinutes}
          max={bounds.prepMinutes}
          onChange={(prepMinutes) => onChange({ ...value, prepMinutes })}
        />
        <FilterSlider
          name="Max. Gesamtdauer"
          value={value.totalMinutes}
          max={bounds.totalMinutes}
          onChange={(totalMinutes) => onChange({ ...value, totalMinutes })}
        />
        <RecipeCalorieRange
          value={value.calories}
          onChange={(calories) => onChange({ ...value, calories })}
        />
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
