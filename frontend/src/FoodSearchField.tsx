import { Search, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { Food } from "./api/client";
import { foodMatchesSearch } from "./barcodes";

function foodSuggestionDetails(food: Food) {
  return [food.brand, food.storage_location].filter((value) => value?.trim()).join(" | ");
}

export function formatFoodSuggestionLabel(food: Food) {
  return [food.name, foodSuggestionDetails(food)].filter((value) => value.trim()).join(" | ");
}

export function FoodSearchField({
  foods,
  onChange,
  onSelect,
  required,
  selectedFoodId,
  value,
}: {
  foods: Food[];
  onChange: (query: string) => void;
  onSelect: (food: Food) => void;
  required?: boolean;
  selectedFoodId: string;
  value: string;
}) {
  const resultsId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [activeFoodId, setActiveFoodId] = useState<number | null>(null);
  const sortedFoods = useMemo(
    () => foods.slice().sort((first, second) => first.name.localeCompare(second.name, "de")),
    [foods],
  );
  const query = value.trim().toLowerCase();
  const options = useMemo(
    () => open
      ? sortedFoods.filter((food) =>
          foodMatchesSearch(food, query) || formatFoodSuggestionLabel(food).toLowerCase().includes(query),
        ).slice(0, 10)
      : [],
    [open, query, sortedFoods],
  );
  const activeIndex = options.findIndex((food) => food.id === activeFoodId);
  const activeOptionId = activeIndex >= 0 ? `${resultsId}-${options[activeIndex].id}` : undefined;

  useEffect(() => {
    const results = resultsRef.current;
    const activeOption = activeOptionId && document.getElementById(activeOptionId);
    if (!results || !activeOption) return;

    const visible = results.getBoundingClientRect();
    const option = activeOption.getBoundingClientRect();
    if (option.top < visible.top) {
      results.scrollTop += option.top - visible.top;
    } else if (option.bottom > visible.bottom) {
      results.scrollTop += option.bottom - visible.bottom;
    }
  }, [activeOptionId]);

  function closeOptions() {
    setOpen(false);
    setActiveFoodId(null);
  }

  function selectFood(food: Food) {
    onSelect(food);
    closeOptions();
  }

  function updateSearch(query: string) {
    onChange(query);
    setOpen(true);
    setActiveFoodId(null);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      closeOptions();
    } else if (event.key === "Enter" && open && options.length > 0) {
      event.preventDefault();
      selectFood(options[activeIndex >= 0 ? activeIndex : 0]);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
      } else if (options.length > 0) {
        const nextIndex = event.key === "ArrowDown"
          ? Math.min(activeIndex + 1, options.length - 1)
          : activeIndex < 0 ? options.length - 1 : Math.max(0, activeIndex - 1);
        setActiveFoodId(options[nextIndex].id);
      }
    }
  }

  return (
    <div
      className="food-search-picker"
      data-search-region
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) closeOptions();
      }}
    >
      <div className="food-search-control">
        <label>
          <span>Lebensmittel</span>
          <span className="food-search-input">
            <Search size={18} />
            <input
              aria-activedescendant={activeOptionId}
              aria-autocomplete="list"
              aria-controls={open ? resultsId : undefined}
              aria-expanded={open}
              autoComplete="off"
              inputMode="search"
              onChange={(event) => updateSearch(event.target.value)}
              onFocus={() => setOpen(true)}
              onKeyDown={handleKeyDown}
              placeholder="Lebensmittel suchen"
              ref={inputRef}
              required={required}
              role="combobox"
              type="text"
              value={value}
            />
          </span>
        </label>
        {value && (
          <button
            aria-label="Suche leeren"
            className="food-search-clear"
            onClick={() => {
              inputRef.current?.focus({ preventScroll: true });
              updateSearch("");
            }}
            type="button"
          >
            <X size={16} />
          </button>
        )}
      </div>
      {open && (
        <div
          aria-label="Lebensmittelvorschläge"
          className="food-search-results"
          id={resultsId}
          ref={resultsRef}
          role="listbox"
        >
          {options.length ? options.map((food) => {
            const details = foodSuggestionDetails(food);
            return (
              <button
                aria-selected={activeIndex >= 0 ? food.id === activeFoodId : String(food.id) === selectedFoodId}
                id={`${resultsId}-${food.id}`}
                key={food.id}
                onClick={() => {
                  selectFood(food);
                  if (navigator.maxTouchPoints > 0) inputRef.current?.blur();
                }}
                onPointerDown={(event) => event.preventDefault()}
                role="option"
                tabIndex={-1}
                type="button"
              >
                <strong>{food.name}</strong>
                {details && <span>{details}</span>}
              </button>
            );
          }) : <div className="food-search-empty" role="status">Kein Lebensmittel gefunden</div>}
        </div>
      )}
    </div>
  );
}
