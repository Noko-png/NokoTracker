const conversionUnits = new Set(["g", "ml", "kg", "mg", "l", "oz", "lb"]);

export function configuredUnitNames(productUnits: Array<{ name: string }>): string[] {
  const names: string[] = [];
  const seen = new Set<string>();
  for (const productUnit of productUnits) {
    const name = productUnit.name.trim();
    const normalizedName = name.toLowerCase();
    if (!name || seen.has(normalizedName)) continue;
    seen.add(normalizedName);
    names.push(name);
  }
  return names;
}

export function configuredConversionUnitNames(productUnits: Array<{ name: string }>): string[] {
  return configuredUnitNames(productUnits)
    .map((name) => name.toLowerCase())
    .filter((name) => conversionUnits.has(name));
}

type ProductUnitDefault = {
  name: string;
  default_conversion_quantity?: number | null;
  default_conversion_unit?: string | null;
};

const massGramFactors: Record<string, number> = {
  g: 1, gram: 1, grams: 1, gramm: 1,
  kg: 1000, kilogram: 1000, kilograms: 1000, kilogramm: 1000,
  mg: 0.001, milligram: 0.001, milligrams: 0.001, milligramm: 0.001,
  oz: 28.3495, ounce: 28.3495, ounces: 28.3495,
  lb: 453.592, lbs: 453.592, pound: 453.592, pounds: 453.592,
};

const volumeGramFactors: Record<string, number> = {
  ml: 1, milliliter: 1, milliliters: 1,
  l: 1000, liter: 1000, liters: 1000,
};

type WeightOptions = {
  // Weight labels require a measured mass. Nutrition also accepts volume and implicit servings.
  massOnly?: boolean;
};

export function unitQuantityToGrams(quantity: number, unit?: string | null, { massOnly = false }: WeightOptions = {}): number | null {
  const name = (unit ?? "").trim().toLowerCase();
  const factor = massGramFactors[name] ?? (massOnly ? undefined : volumeGramFactors[name]);
  return typeof factor === "number" ? quantity * factor : null;
}

type FoodUnitConversion = {
  unit: string;
  quantity: number;
  target_unit?: string | null;
};

const servingAliases = new Set(["serving", "servings", "portion", "portions"]);

export function foodGramsPerUnit(
  food: { serving_size: number; serving_unit: string; conversions?: readonly FoodUnitConversion[] },
  primaryUnit: string,
  unit: string,
  { massOnly = false }: WeightOptions = {},
): number | null {
  const primary = primaryUnit.trim().toLowerCase();
  const serving = food.serving_unit.trim().toLowerCase();
  const servingGrams = massOnly
    ? unitQuantityToGrams(1, primary, { massOnly }) ?? unitQuantityToGrams(food.serving_size, serving, { massOnly }) ?? 0
    : unitQuantityToGrams(food.serving_size, serving) ?? food.serving_size;
  const visited = new Set<string>();

  function resolve(name: string, allowServingAlias: boolean): number | null {
    const grams = unitQuantityToGrams(1, name);
    if (grams !== null) return massOnly ? unitQuantityToGrams(1, name, { massOnly }) : grams;
    if (!name || visited.has(name)) return null;
    visited.add(name);

    const conversion = food.conversions?.find(
      (row) => row.unit.trim().toLowerCase() === name && Number.isFinite(row.quantity) && row.quantity > 0,
    );
    if (conversion) {
      const target = conversion.target_unit?.trim().toLowerCase();
      if (!target) return servingGrams > 0 ? servingGrams / conversion.quantity : null;

      const targetGrams = resolve(target, false);
      if (targetGrams === null) return null;
      const convertedGrams = conversion.quantity * targetGrams;
      return Number.isFinite(convertedGrams) && convertedGrams > 0 ? convertedGrams : null;
    }

    if (name === primary) return servingGrams > 0 ? servingGrams : null;
    if (!massOnly && name === serving) return 1;
    if (!massOnly && allowServingAlias && servingAliases.has(name)) return servingGrams > 0 ? servingGrams : null;
    return null;
  }

  return resolve(unit.trim().toLowerCase(), true);
}

export function defaultConversionForProductUnit(
  productUnit: ProductUnitDefault,
  currentSize: string,
  currentUnit: string,
) {
  const quantity = productUnit.default_conversion_quantity;
  const targetUnit = productUnit.default_conversion_unit;
  if (quantity != null && Number.isFinite(quantity) && quantity > 0 && targetUnit) {
    return { serving_size: String(quantity), serving_unit: targetUnit };
  }

  const directGrams = unitQuantityToGrams(1, productUnit.name);
  if (directGrams !== null) {
    return { serving_size: String(directGrams), serving_unit: "g" };
  }

  return { serving_size: currentSize || "100", serving_unit: currentUnit || "g" };
}

export function inventorySnapshotGramsPerUnit(
  item: { unit: string; serving_size?: number; serving_unit?: string },
  foodUnit: string,
  foodConversions: readonly FoodUnitConversion[],
): number | null {
  const unit = item.unit.trim().toLowerCase();
  const hasFoodConversion = foodConversions.some(
    (conversion) => conversion.quantity > 0 && conversion.unit.trim().toLowerCase() === unit,
  );
  if (!unit || unitQuantityToGrams(1, unit) !== null || unit === foodUnit.trim().toLowerCase() || hasFoodConversion) {
    return null;
  }
  if (item.serving_size == null || !Number.isFinite(item.serving_size) || item.serving_size <= 0 || !item.serving_unit) {
    return null;
  }
  return unitQuantityToGrams(item.serving_size, item.serving_unit) ?? item.serving_size;
}
