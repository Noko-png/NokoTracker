import { addFoodBarcode, foodBarcodes, foodMatchesSearch, normalizeBarcodes } from "./barcodes";
import { ApiResponseError } from "./api/response";
import { DatabaseImportForm } from "./DatabaseImportForm";
import { DatabaseReset } from "./DatabaseReset";
import { FoodSearchField, formatFoodSuggestionLabel } from "./FoodSearchField";
import { foodInventoryUnitNames } from "./foodInventory";
import { InventoryUnderflowDialog } from "./InventoryUnderflowDialog";
import { PreparedMealPlanDialog } from "./PreparedMealPlanDialog";
import { isMealPrepSlotLog, mealPrepSlots, mealPrepSource, mealPrepWeekDates, type MealPrepSlotKey } from "./mealPrep";
import { resolveProfileId } from "./profileSelection";
import {
  configuredConversionUnitNames,
  configuredUnitNames,
  defaultConversionForProductUnit,
  foodGramsPerUnit,
  inventorySnapshotGramsPerUnit,
  unitQuantityToGrams,
} from "./productUnitDefaults";
import { RecipeImage, RecipeImageField } from "./RecipeImage";
import { RecipeFilters, type RecipeFilterValues } from "./RecipeFilters";
import { RecipeImportDialog } from "./RecipeImportDialog";
import { recipeImageUpdate } from "./recipeImagePath";
import { watchSearchViewport } from "./searchViewport";
import { TrainingSchedulePanel, TrainingOccurrenceActions, TrainingScheduleHistory, isTrainingOccurrenceCompleted, type TrainingShiftDirection } from "./TrainingSchedulePanel";
import { TrainingSeriesPlans } from "./TrainingSeriesPlans";
import { TrainingSpreadsheetView } from "./TrainingSpreadsheetView";
import { normalizeTrainingExerciseName, trainingAlternativeExercise } from "./trainingSpreadsheet";
import {
  formatFractionalQuantity,
  normalizeFractionalQuantityValue,
  newBookingKey,
} from "./quantity";
import {
  AlertTriangle,
  Apple,
  ArrowLeftRight,
  BarChart3,
  CalendarDays,
  CalendarPlus,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Copy,
  Database,
  Download,
  Dumbbell,
  Eye,
  EyeOff,
  Filter,
  FlaskConical,
  Gauge,
  LayoutDashboard,
  Menu,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ScanBarcode,
  ShoppingCart,
  Scale,
  Soup,
  Trash2,
  Upload,
  Utensils,
  X,
} from "lucide-react";
import type {
  ChangeEvent,
  Dispatch,
  CSSProperties,
  FormEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  RefObject,
  SetStateAction,
  TouchEvent as ReactTouchEvent,
} from "react";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";

import {
  API_BASE_URL,
  getSession,
  type SessionInfo,
  type CalendarEvent,
  type CalendarEventCreate,
  type CalendarGroup,
  type CalendarGroupCreate,
  type CsvImportResult,
  type DatabaseImportResult,
  type DatabaseImportOptions,
  type DashboardSummary,
  type Food,
  type FoodConversionCreate,
  type FoodBarcodeLookup,
  type FoodBarcodePreview,
  type InventoryItem,
  type InventoryItemSummary,
  type InventoryWarnings,
  type MacroValues,
  type MealLog,
  type MealPrepSelection,
  type NutritionDay,
  type ProductGroup,
  type ProductGroupCreate,
  type ProductUnit,
  type ProductUnitCreate,
  type ProductUnitUpdate,
  type Recipe,
  type RecipeIngredient,
  type RecipePrepareOptions,
  type RecipePrepareResult,
  type RecipeNutrition,
  type RecipeShoppingListMode,
  type RecipeShoppingListSyncResult,
  type ReceiptImportBookItem,
  type ReceiptImportBookRequest,
  type ReceiptImportBookResult,
  type ReceiptImportPreview,
  type ReceiptImportStatus,
  type ShoppingListItem,
  type ShoppingListInventoryImportResult,
  type ShoppingListInventoryUnknownAction,
  type StorageLocation,
  type StorageLocationCreate,
  type StorageLocationUpdate,
  type ThemeName,
  type TrainingExercise,
  type TrainingExerciseDefinition,
  type TrainingExerciseDefinitionValues,
  type TrainingPlan,
  type TrainingSession,
  type User,
  type UserCreate,
  type WeightEntry,
  type WeightEntryCreate,
  bookReceiptImport,
  checkShoppingListItem,
  createCalendarEvent,
  createCalendarGroup,
  createFood,
  createInventoryItem,
  createShoppingListItem,
  createProductGroup,
  createProductUnit,
  createRecipeIngredient,
  createStorageLocation,
  createMealLog,
  createRecipe,
  createTrainingExercise,
  createTrainingExerciseDefinition,
  createTrainingPlan,
  createTrainingSession,
  createUser,
  createWeightEntry,
  decreaseInventoryItem,
  deductMealLogInventory,
  deleteWeightEntry,
  deleteInventoryItem,
  deleteMealLog,
  deleteCalendarEvent,
  truncateCalendarSeries,
  deleteCalendarGroup,
  deleteFood,
  deleteProductGroup,
  deleteProductUnit,
  deleteRecipe,
  deleteRecipeIngredient,
  deleteStorageLocation,
  deleteShoppingListItem,
  deleteTrainingExercise,
  deleteTrainingExerciseDefinition,
  deleteTrainingPlan,
  deleteTrainingSession,
  deleteUser,
  duplicateRecipe,
  exportDatabaseBackup,
  exportRecipeBackup,
  generateShoppingListFromLowStock,
  getCalendarGroups,
  getCalendarEvents,
  getDashboardSummary,
  getFoods,
  getInventory,
  getInventoryWarnings,
  getMealLogs,
  getNutritionDay,
  getProductGroups,
  getProductUnits,
  getRecipeNutrition,
  getRecipePrepareOptions,
  getRecipes,
  getShoppingList,
  getStorageLocations,
  getTrainingPlans,
  getAllTrainingExerciseDefinitions,
  getAllTrainingSessions,
  getUsers,
  getWeightEntries,
  importDatabaseBackup,
  importGrocyCsv,
  importGrocyCsvUpload,
  importShoppingListToInventory,
  increaseInventoryItem,
  lookupFoodByBarcode,
  excludeCalendarOccurrence,
  advanceCalendarOccurrence,
  skipCalendarOccurrence,
  undoCalendarShift,
  prepareRecipe,
  planPreparedMeals,
  previewFoodByBarcode,
  previewReceiptImport,
  uncheckShoppingListItem,
  updateShoppingListItem,
  updateInventoryItem,
  updateFood,
  updateMealLog,
  updateCalendarGroup,
  updateProductGroup,
  updateProductUnit,
  updateRecipe,
  updateRecipeIngredient,
  updateStorageLocation,
  updateTrainingPlan,
  updateTrainingExercise,
  updateTrainingExerciseDefinition,
  updateUser,
  updateCalendarEvent,
  updateWeightEntry,
  syncRecipeShoppingList,
} from "./api/client";
import {
  type CalendarOccurrence,
  addDays,
  dateAtEndOfDay,
  dateFromLocalValue,
  getCalendarOccurrences,
  getCalendarTrainingPlanIds,
  getLocalDate,
  recurrencePayload,
  withCalendarDate,
} from "./calendar";
import { CalendarRecurrenceFields } from "./CalendarRecurrenceFields";
import { CalendarIcsTransfer } from "./CalendarIcsTransfer";
import { getIcsOccurrences } from "./api/client";
import { HealthTestPage } from "./HealthTestPage";
import { NutritionTestCards } from "./NutritionTestCards";

type BarcodeDetectorResult = {
  rawValue: string;
};

type BarcodeDetectorConstructor = new (options?: {
  formats?: string[];
}) => {
  detect: (source: HTMLVideoElement) => Promise<BarcodeDetectorResult[]>;
};

type DeductableInventoryItem = (InventoryItem | InventoryItemSummary) & {
  barcode?: string | null;
};

type InventoryDeduction = {
  amount: number;
  inventoryItem: DeductableInventoryItem;
};

type Page =
  | "dashboard"
  | "todos"
  | "calendar"
  | "foods"
  | "masterData"
  | "recipes"
  | "nutrition"
  | "training"
  | "shopping"
  | "settings"
  | "beta";

type InventoryStatus = "ok" | "low" | "expiring" | "expired";

type InventoryColumnKey =
  | "brand"
  | "product_group"
  | "quantity"
  | "conversion"
  | "minimum_quantity"
  | "purchase_date"
  | "expiry_days"
  | "expiry_date"
  | "price"
  | "calories"
  | "protein"
  | "fat"
  | "carbs"
  | "status";

type InventoryColumnDefinition = {
  key: InventoryColumnKey;
  label: string;
  render: (item: InventoryItem, context: InventoryDisplayContext) => React.ReactNode;
};

type InventoryDisplayContext = {
  lowStockFoodIds: ReadonlySet<number>;
  productUnits: ProductUnit[];
};

type InventoryForm = {
  expected_updated_at: string;
  food_id: string;
  food_query: string;
  name: string;
  emoji: string;
  brand: string;
  category: string;
  quantity: string;
  unit: string;
  minimum_quantity: string;
  storage_location: string;
  expiry_days: string;
  purchase_date: string;
  price: string;
  barcode: string;
  image_path: string;
  notes: string;
  product_group_id: string;
  product_unit_id: string;
  serving_size: string;
  serving_unit: string;
  calories_per_100g: string;
  protein_per_100g: string;
  fat_per_100g: string;
  carbs_per_100g: string;
};

type MasterDataTab = "foods" | "recipes" | "locations" | "units" | "groups" | "exercises" | "training";

type RecipeSort = "name" | "tag" | "servings" | "calories" | "calories-desc";

type FoodConversionForm = {
  source_unit: string;
  quantity: string;
  unit: string;
};

type FoodForm = {
  name: string;
  emoji: string;
  brand: string;
  category: string;
  storage_location: string;
  product_group_id: string;
  product_unit_id: string;
  minimum_quantity: string;
  barcodes: string[];
  purchase_date: string;
  expiry_days: string;
  price: string;
  serving_size: string;
  serving_unit: string;
  conversions: FoodConversionForm[];
  calories_per_100g: string;
  protein_per_100g: string;
  fat_per_100g: string;
  carbs_per_100g: string;
  fiber_per_100g: string;
  sugar_per_100g: string;
  caffeine_mg_per_100g: string;
};

type StorageLocationForm = {
  name: string;
};

type ProductGroupForm = {
  name: string;
  priority: string;
  default_expiry_days: string;
  default_storage_location: string;
};

type ProductUnitForm = {
  name: string;
  default_conversion_quantity: string;
  default_conversion_unit: string;
};

type RecipeForm = {
  cook_time_minutes: string;
  description: string;
  emoji: string;
  image_path: string;
  instructions: string;
  name: string;
  prep_time_minutes: string;
  servings: string;
  spices: string[];
  tags: string;
};

type RecipeIngredientForm = {
  food_id: string;
  food_query: string;
  quantity: string;
  unit: string;
  notes: string;
};

type PendingRecipeIngredient = {
  temp_id: string;
  food: Food;
  food_id: number;
  quantity: number;
  unit: string;
  notes?: string | null;
};

type MealLogTransferMode = "copy" | "move";

type MealForm = {
  kind: "food" | "recipe" | "quick";
  target_id: string;
  quantity: string;
  unit: string;
  meal_type: string;
  date: string;
  time: string;
  notes: string;
  quick_name: string;
  quick_calories: string;
  quick_protein: string;
  quick_fat: string;
  quick_carbs: string;
};

type ShoppingForm = {
  food_id: string;
  name: string;
  quantity: string;
  source: "food" | "text";
  unit: string;
  notes: string;
};

type CalendarForm = {
  entry_type: "event" | "task";
  title: string;
  date: string;
  end_date: string;
  start_time: string;
  end_time: string;
  all_day: boolean;
  recurrence_frequency: CalendarEvent["recurrence_frequency"];
  recurrence_interval: string;
  recurrence_until: string;
  cycle_training_days: string;
  cycle_rest_days: string;
  training_plan_ids: string[];
  location: string;
  description: string;
  group_id: string;
};

type CalendarGroupForm = {
  name: string;
  color: string;
  suppresses_group_ids: number[];
  hide_from_dashboard_and_month: boolean;
};

type CalendarView = "day" | "week" | "month";

type WeightForm = {
  date: string;
  weight_kg: string;
  notes: string;
};

type TodoForm = {
  notes: string;
};

type TrainingPlanForm = {
  name: string;
};

type TrainingExerciseForm = {
  plan_id: string;
  exercise_definition_id: string;
  default_set_count: string;
  notes: string;
};

type TrainingSetForm = {
  exercise_id: string;
  set_index: string;
  weight_kg: number;
  reps: string;
  notes: string;
};

type TrainingSessionForm = {
  plan_id: string;
  date: string;
  sets: TrainingSetForm[];
  alternative_exercises?: Record<string, number | string | null>;
  calendar_event_id?: number | null;
  calendar_occurrence_start_at?: string | null;
};

type CalendarTimeSelection = {
  dayIndex: number;
  startSlot: number;
  endSlot: number;
};

type CalendarDateSelection = {
  startIndex: number;
  endIndex: number;
};

type CalendarDateSelectionPointer = {
  pointerId: number;
  pointerType: string;
  startIndex: number;
  startX: number;
  startY: number;
  active: boolean;
};

type CalendarSwipeTouch = {
  startX: number;
  startY: number;
  swiping: boolean;
};

type UserForm = {
  username: string;
  home_assistant_user_id: string;
  theme: ThemeName;
  daily_calories: string;
  protein_percent: string;
  fat_percent: string;
  carbs_percent: string;
};

type UserSettingsForm = {
  theme: ThemeName;
  daily_calories: string;
  protein_percent: string;
  fat_percent: string;
  carbs_percent: string;
};

type CsvImportForm = {
  dryRun: boolean;
};

const navigation = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "todos", label: "ToDo Tracker", icon: CheckCircle2 },
  { id: "nutrition", label: "Kalorientracker", icon: Gauge },
  { id: "training", label: "Training", icon: Dumbbell },
  { id: "calendar", label: "Kalender", icon: CalendarDays },
  { id: "foods", label: "Bestandsübersicht", icon: Apple },
  { id: "shopping", label: "Einkaufsliste", icon: ShoppingCart },
  { id: "recipes", label: "Gerichte", icon: Soup },
] as const;

const settingsNavigationItem = {
  id: "settings",
  label: "Einstellungen",
  icon: Settings,
} as const;

const betaNavigationItem = {
  id: "beta",
  label: "Beta",
} as const;

const pageNavigation = [...navigation, settingsNavigationItem, betaNavigationItem] as const;

const themeOptions: Array<{
  id: ThemeName;
  label: string;
  swatches: string[];
}> = [
  {
    id: "light",
    label: "Light",
    swatches: ["#ffffff", "#2563eb", "#15803d"],
  },
  {
    id: "dark",
    label: "Dark",
    swatches: ["#0f172a", "#60a5fa", "#22c55e"],
  },
  {
    id: "purple",
    label: "Purple",
    swatches: ["#f5f3ff", "#7c3aed", "#14b8a6"],
  },
  {
    id: "google",
    label: "Google",
    swatches: ["#ffffff", "#4285f4", "#fbbc05"],
  },
];

const macroMeta: Array<{
  key: keyof MacroValues;
  label: string;
  unit: string;
  tone: string;
}> = [
  { key: "calories", label: "Kalorien", unit: "kcal", tone: "blue" },
  { key: "protein", label: "Protein", unit: "g", tone: "green" },
  { key: "fat", label: "Fett", unit: "g", tone: "amber" },
  { key: "carbs", label: "Kohlenhydrate", unit: "g", tone: "red" },
];

const appVersion = "3.1.83";
const maxRecipeSpices = 100;
const updateSourceLabel = "main / github.com/Noko-png/NokoTracker";

const emptyNutrition: NutritionDay = {
  date: getLocalDate(),
  user_id: 1,
  totals: { calories: 0, protein: 0, fat: 0, carbs: 0 },
  goals: { calories: 2500, protein: 156.25, fat: 83.33, carbs: 281.25 },
  remaining: { calories: 2500, protein: 156.25, fat: 83.33, carbs: 281.25 },
  percentages: { calories: 0, protein: 0, fat: 0, carbs: 0 },
};

const defaultFoodEmoji = "🍽️";
const defaultInventoryEmoji = "📦";
const defaultRecipeEmoji = "🍲";

function isReferencedDeleteError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }
  const message = error.message.toLowerCase();
  return message.includes("referenced") || message.includes("foreign key");
}

function apiErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "API-Fehler";
}

function isRecipeStockShortageError(error: unknown) {
  return apiErrorMessage(error).toLowerCase().includes("nicht genug bestand");
}

function createInitialInventoryForm(): InventoryForm {
  return {
    expected_updated_at: "",
    food_id: "",
    food_query: "",
    name: "",
    emoji: defaultInventoryEmoji,
    brand: "",
    category: "",
    quantity: "1",
    unit: "pcs",
    minimum_quantity: "0",
    storage_location: "",
    expiry_days: "",
    purchase_date: getLocalDate(),
    price: "",
    barcode: "",
    image_path: "",
    notes: "",
    product_group_id: "",
    product_unit_id: "",
    serving_size: "100",
    serving_unit: "g",
    calories_per_100g: "0",
    protein_per_100g: "0",
    fat_per_100g: "0",
    carbs_per_100g: "0",
  };
}

function createInitialFoodForm(): FoodForm {
  return {
    name: "",
    emoji: defaultFoodEmoji,
    brand: "",
    category: "",
    storage_location: "",
    product_group_id: "",
    product_unit_id: "",
    minimum_quantity: "0",
    barcodes: [""],
    purchase_date: getLocalDate(),
    expiry_days: "",
    price: "",
    serving_size: "100",
    serving_unit: "g",
    conversions: [],
    calories_per_100g: "0",
    protein_per_100g: "0",
    fat_per_100g: "0",
    carbs_per_100g: "0",
    fiber_per_100g: "0",
    sugar_per_100g: "0",
    caffeine_mg_per_100g: "",
  };
}

const initialStorageLocationForm: StorageLocationForm = {
  name: "",
};

const initialProductGroupForm: ProductGroupForm = {
  name: "",
  priority: "0",
  default_expiry_days: "",
  default_storage_location: "",
};

const initialProductUnitForm: ProductUnitForm = {
  name: "",
  default_conversion_quantity: "",
  default_conversion_unit: "",
};

const initialRecipeForm: RecipeForm = {
  cook_time_minutes: "",
  description: "",
  emoji: defaultRecipeEmoji,
  image_path: "",
  instructions: "",
  name: "",
  prep_time_minutes: "",
  servings: "1",
  spices: [],
  tags: "",
};

const initialRecipeIngredientForm: RecipeIngredientForm = {
  food_id: "",
  food_query: "",
  quantity: "1",
  unit: "",
  notes: "",
};

const draftRecipeIngredientKey = -1;

const initialMealForm: MealForm = {
  kind: "food",
  target_id: "",
  quantity: "100",
  unit: "g",
  meal_type: "lunch",
  date: "",
  time: "12:00",
  notes: "",
  quick_name: "",
  quick_calories: "",
  quick_protein: "",
  quick_fat: "",
  quick_carbs: "",
};

const initialShoppingForm: ShoppingForm = {
  food_id: "",
  name: "",
  quantity: "",
  source: "food",
  unit: "pcs",
  notes: "",
};

const initialTodoForm: TodoForm = {
  notes: "",
};

const initialTrainingPlanForm: TrainingPlanForm = {
  name: "",
};

const defaultTrainingSetCount = 3;
const maxTrainingSetCount = 100;

const initialTrainingExerciseForm: TrainingExerciseForm = {
  plan_id: "",
  exercise_definition_id: "",
  default_set_count: String(defaultTrainingSetCount),
  notes: "",
};

const initialTrainingSessionForm: TrainingSessionForm = {
  plan_id: "",
  date: getLocalDate(),
  sets: [],
};

function createTrainingSetForm(
  exercise: TrainingExercise,
  index: number,
): TrainingSetForm {
  return {
    exercise_id: String(exercise.id),
    set_index: String(index + 1),
    weight_kg: 0,
    reps: "",
    notes: "",
  };
}

function validTrainingSetCount(count: number) {
  return Number.isInteger(count) && count >= 1 && count <= maxTrainingSetCount;
}

function trainingSetCount(exercise: TrainingExercise) {
  const count = exercise.default_set_count ?? defaultTrainingSetCount;
  return validTrainingSetCount(count) ? count : defaultTrainingSetCount;
}

function createPlannedTrainingSets(exercise: TrainingExercise) {
  return Array.from({ length: trainingSetCount(exercise) }, (_, index) =>
    createTrainingSetForm(exercise, index),
  );
}

function createTrainingSessionFormForPlan(
  plan?: TrainingPlan | null,
): TrainingSessionForm {
  return {
    ...initialTrainingSessionForm,
    plan_id: plan ? String(plan.id) : "",
    sets: plan?.exercises.flatMap(createPlannedTrainingSets) ?? [],
  };
}

function isTrainingAlternative(
  definition: TrainingExerciseDefinition,
  planned: TrainingExercise,
) {
  return planned.exercise_definition_id == null
    ? normalizeTrainingExerciseName(definition.name) !== normalizeTrainingExerciseName(planned.name)
    : definition.id !== planned.exercise_definition_id;
}

function resolveTrainingAlternative(
  value: number | string | null | undefined,
  definitions: TrainingExerciseDefinition[],
  planned: TrainingExercise,
) {
  if (typeof value === "number") {
    const definition = definitions.find((item) => item.id === value);
    return definition && isTrainingAlternative(definition, planned) ? definition : undefined;
  }
  if (!value?.trim()) return undefined;
  // Drafts from before the catalog picker stored the name.
  const name = normalizeTrainingExerciseName(value);
  const matches = definitions.filter((item) => normalizeTrainingExerciseName(item.name) === name);
  return matches.length === 1 && isTrainingAlternative(matches[0], planned) ? matches[0] : undefined;
}

function createCalendarForm(date = getLocalDate()): CalendarForm {
  return {
    entry_type: "event",
    title: "",
    date,
    end_date: date,
    start_time: "09:00",
    end_time: "10:00",
    all_day: false,
    recurrence_frequency: "none",
    recurrence_interval: "1",
    recurrence_until: "",
    cycle_training_days: "2",
    cycle_rest_days: "1",
    training_plan_ids: [],
    location: "",
    description: "",
    group_id: "",
  };
}

const initialCalendarGroupForm: CalendarGroupForm = {
  name: "",
  color: "#2563eb",
  suppresses_group_ids: [],
  hide_from_dashboard_and_month: false,
};

const initialUserForm: UserForm = {
  username: "",
  home_assistant_user_id: "",
  theme: "light",
  daily_calories: "2500",
  protein_percent: "25",
  fat_percent: "30",
  carbs_percent: "45",
};

const initialUserSettingsForm: UserSettingsForm = {
  theme: "light",
  daily_calories: "2500",
  protein_percent: "25",
  fat_percent: "30",
  carbs_percent: "45",
};

const initialCsvImportForm: CsvImportForm = {
  dryRun: false,
};

function createInitialWeightForm(): WeightForm {
  return {
    date: getLocalDate(),
    weight_kg: "",
    notes: "",
  };
}

function parseDecimalNumber(value: string) {
  return Number(value.replace(/,/g, "."));
}

function parseNumberInput(value: string) {
  const trimmed = value.trim();
  if (trimmed === "") {
    return Number.NaN;
  }

  const mixedFractionMatch = trimmed.match(
    /^([+-]?\d+(?:[,.]\d+)?)\s+(\d+(?:[,.]\d+)?)\s*\/\s*(\d+(?:[,.]\d+)?)$/,
  );
  if (mixedFractionMatch) {
    const whole = parseDecimalNumber(mixedFractionMatch[1]);
    const numerator = parseDecimalNumber(mixedFractionMatch[2]);
    const denominator = parseDecimalNumber(mixedFractionMatch[3]);
    if (
      !Number.isFinite(whole) ||
      !Number.isFinite(numerator) ||
      !Number.isFinite(denominator) ||
      denominator === 0
    ) {
      return Number.NaN;
    }
    const fraction = numerator / denominator;
    return mixedFractionMatch[1].startsWith("-") ? whole - fraction : whole + fraction;
  }

  const fractionMatch = trimmed.match(
    /^([+-]?\d+(?:[,.]\d+)?)\s*\/\s*([+-]?\d+(?:[,.]\d+)?)$/,
  );
  if (fractionMatch) {
    const numerator = parseDecimalNumber(fractionMatch[1]);
    const denominator = parseDecimalNumber(fractionMatch[2]);
    if (
      !Number.isFinite(numerator) ||
      !Number.isFinite(denominator) ||
      denominator === 0
    ) {
      return Number.NaN;
    }
    return numerator / denominator;
  }

  return parseDecimalNumber(trimmed);
}

function parseQuantityInput(value: string) {
  const parsed = parseNumberInput(value);
  return Number.isFinite(parsed)
    ? normalizeFractionalQuantityValue(parsed)
    : Number.NaN;
}

function toNumber(value: string, fallback = 0) {
  const parsed = parseNumberInput(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toQuantityNumber(value: string, fallback = 0) {
  const parsed = parseQuantityInput(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function optionalNumber(value: string) {
  return value.trim() === "" ? null : toNumber(value);
}

function optionalQuantityNumber(value: string) {
  return value.trim() === "" ? null : toQuantityNumber(value);
}

function optionalInteger(value: string) {
  const parsed = optionalNumber(value);
  return parsed === null ? null : Math.trunc(parsed);
}

function optionalText(value: string) {
  return value.trim() === "" ? null : value.trim();
}

function toFormValue(value?: string | number | null) {
  return value === null || value === undefined ? "" : String(value);
}

function userPreferencesFromUser(user?: User | null): UserSettingsForm {
  if (!user) {
    return initialUserSettingsForm;
  }
  return {
    theme: user.theme,
    daily_calories: toFormValue(user.daily_calories),
    protein_percent: toFormValue(user.protein_percent),
    fat_percent: toFormValue(user.fat_percent),
    carbs_percent: toFormValue(user.carbs_percent),
  };
}

function userFormFromUser(user: User): UserForm {
  return {
    username: user.username,
    home_assistant_user_id: user.home_assistant_user_id ?? "",
    ...userPreferencesFromUser(user),
  };
}

function userPayloadFromForm(form: UserForm): UserCreate {
  return {
    username: form.username,
    home_assistant_user_id: optionalText(form.home_assistant_user_id),
    ...userSettingsPayloadFromForm(form),
  };
}

function userSettingsPayloadFromForm(form: UserSettingsForm): Required<Pick<
  UserCreate,
  | "theme"
  | "daily_calories"
  | "protein_percent"
  | "fat_percent"
  | "carbs_percent"
>> {
  return {
    theme: form.theme,
    daily_calories: toNumber(form.daily_calories, 2500),
    protein_percent: toNumber(form.protein_percent, 25),
    fat_percent: toNumber(form.fat_percent, 30),
    carbs_percent: toNumber(form.carbs_percent, 45),
  };
}

function macroPercentTotal(form: UserSettingsForm) {
  return (
    toNumber(form.protein_percent) +
    toNumber(form.fat_percent) +
    toNumber(form.carbs_percent)
  );
}

function macroGoalsFromPercentages(form: UserSettingsForm) {
  const calories = Math.max(toNumber(form.daily_calories, 0), 0);
  return {
    calories,
    protein: (calories * toNumber(form.protein_percent, 0)) / 100 / 4,
    fat: (calories * toNumber(form.fat_percent, 0)) / 100 / 9,
    carbs: (calories * toNumber(form.carbs_percent, 0)) / 100 / 4,
  };
}

function createDraftId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

function formatNumber(value: number, maximumFractionDigits = 1) {
  return new Intl.NumberFormat("de-DE", {
    maximumFractionDigits,
  }).format(value);
}

function formatMacroAmount(value: number, macro: keyof MacroValues) {
  return formatNumber(value, macro === "calories" ? 0 : 1);
}

function formatSignedWeight(value: number) {
  if (!Number.isFinite(value) || Math.abs(value) < 0.05) {
    return "0,0 kg";
  }
  return `${value > 0 ? "+" : ""}${formatNumber(value, 1)} kg`;
}

function formatRecipeShoppingAction(
  action: RecipeShoppingListSyncResult["items"][number]["action"],
) {
  if (action === "created") {
    return "Neu auf Liste";
  }
  if (action === "updated") {
    return "Menge erhoeht";
  }
  return "Bereits abgedeckt";
}

function parseInventoryQuantity(value: string, label: string) {
  if (value.trim() === "") {
    return 0;
  }

  const parsed = parseQuantityInput(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`${label} muss eine Zahl oder ein Bruch sein.`);
  }
  if (parsed < 0) {
    throw new Error(`${label} darf nicht negativ sein.`);
  }
  return parsed;
}

function clampPercent(value: number) {
  return Math.min(Math.max(value, 0), 100);
}

function formatCurrency(value?: number | null) {
  if (value === undefined || value === null) {
    return "-";
  }
  return new Intl.NumberFormat("de-DE", {
    currency: "EUR",
    style: "currency",
  }).format(value);
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("de-DE", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatDate(value?: string | null) {
  if (!value) {
    return "-";
  }
  return new Intl.DateTimeFormat("de-DE", {
    dateStyle: "medium",
  }).format(new Date(`${value}T00:00:00`));
}

function formatMonth(value: string) {
  return new Intl.DateTimeFormat("de-DE", {
    month: "long",
    year: "numeric",
  }).format(new Date(`${value}T00:00:00`));
}

function formatCalendarTime(value: Date) {
  return new Intl.DateTimeFormat("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}

function formatTimeInput(value: Date) {
  return `${String(value.getHours()).padStart(2, "0")}:${String(
    value.getMinutes(),
  ).padStart(2, "0")}`;
}

function timeSlotLabel(slot: number) {
  const hours = Math.floor(slot / 2);
  const minutes = slot % 2 === 0 ? "00" : "30";
  return `${String(hours).padStart(2, "0")}:${minutes}`;
}

function timeSlotEndLabel(slot: number) {
  return slot >= 48 ? "23:59" : timeSlotLabel(slot);
}

function occurrenceStartSlot(occurrence: CalendarOccurrence) {
  return Math.max(
    0,
    Math.floor((occurrence.startAt.getHours() * 60 + occurrence.startAt.getMinutes()) / 30),
  );
}

function occurrenceEndSlot(occurrence: CalendarOccurrence) {
  const end = occurrence.endAt ?? new Date(occurrence.startAt.getTime() + 60 * 60 * 1000);
  const minutes = end.getHours() * 60 + end.getMinutes() + end.getSeconds() / 60;
  const slot = Math.ceil(minutes / 30);
  return Math.min(Math.max(slot, occurrenceStartSlot(occurrence) + 1), 48);
}

function layoutTimedOccurrences(occurrences: CalendarOccurrence[]) {
  const entries = occurrences.filter((occurrence) => !occurrence.allDay).map((occurrence) => ({
    occurrence,
    startSlot: occurrenceStartSlot(occurrence),
    endSlot: occurrenceEndSlot(occurrence),
  }));
  const groups: { endSlot: number; laneEnds: number[]; entries: (typeof entries[number] & { lane: number })[] }[] = [];
  for (const entry of entries.sort((a, b) => a.startSlot - b.startSlot || b.endSlot - a.endSlot)) {
    let group = groups[groups.length - 1];
    if (!group || entry.startSlot >= group.endSlot) {
      group = { endSlot: entry.endSlot, laneEnds: [], entries: [] };
      groups.push(group);
    }
    const freeLane = group.laneEnds.findIndex((end) => end <= entry.startSlot);
    const lane = freeLane === -1 ? group.laneEnds.length : freeLane;
    group.laneEnds[lane] = entry.endSlot;
    group.endSlot = Math.max(group.endSlot, entry.endSlot);
    group.entries.push({ ...entry, lane });
  }
  return groups.flatMap(({ laneEnds, entries }) => entries.map((entry) => ({ ...entry, laneCount: laneEnds.length })));
}

function timeValueToSlot(value: string, fallback: number, round = Math.floor) {
  const [hours, minutes] = value.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return fallback;
  }
  return Math.min(Math.max(round((hours * 60 + minutes) / 30), 0), 48);
}

function monthGridDates(selectedDate: string) {
  const firstOfMonth = dateFromLocalValue(selectedDate);
  firstOfMonth.setDate(1);
  const mondayOffset = (firstOfMonth.getDay() + 6) % 7;
  const firstCell = addDays(firstOfMonth, -mondayOffset);
  return Array.from({ length: 42 }, (_, index) => addDays(firstCell, index));
}

function weekGridDates(selectedDate: string) {
  const current = dateFromLocalValue(selectedDate);
  const mondayOffset = (current.getDay() + 6) % 7;
  const monday = addDays(current, -mondayOffset);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

function getVisibleCalendarDates(view: CalendarView, selectedDate: string) {
  if (view === "day") {
    return [dateFromLocalValue(selectedDate)];
  }
  if (view === "week") {
    return weekGridDates(selectedDate);
  }
  return monthGridDates(selectedDate);
}

function moveCalendarMonth(value: string, amount: number) {
  const next = dateFromLocalValue(value);
  next.setDate(1);
  next.setMonth(next.getMonth() + amount);
  return getLocalDate(next);
}

function moveCalendarView(value: string, view: CalendarView, amount: number) {
  if (view === "month") {
    return moveCalendarMonth(value, amount);
  }

  const next = dateFromLocalValue(value);
  next.setDate(next.getDate() + amount * (view === "week" ? 7 : 1));
  return getLocalDate(next);
}

function formatCalendarViewTitle(view: CalendarView, selectedDate: string) {
  if (view === "month") {
    return formatMonth(selectedDate);
  }
  if (view === "day") {
    return formatDate(selectedDate);
  }

  const week = weekGridDates(selectedDate);
  return `${formatDate(getLocalDate(week[0]))} - ${formatDate(
    getLocalDate(week[week.length - 1]),
  )}`;
}

function formatOccurrenceTitle(occurrence: CalendarOccurrence) {
  const { event, trainingPlanName } = occurrence;
  if (getCalendarTrainingPlanIds(event).length > 1 && trainingPlanName && trainingPlanName !== event.title) {
    return `${trainingPlanName} · ${event.title}`;
  }
  return event.title;
}

function formatOccurrenceTime(occurrence: CalendarOccurrence) {
  if (occurrence.allDay) {
    return "Ganztagig";
  }
  if (occurrence.endAt) {
    return `${formatCalendarTime(occurrence.startAt)} - ${formatCalendarTime(occurrence.endAt)}`;
  }
  return formatCalendarTime(occurrence.startAt);
}

function isCalendarSeries(event: CalendarEvent) {
  return event.recurrence_frequency !== "none" || Boolean(event.ics_is_series);
}

function createCalendarFormFromEvent(event: CalendarEvent): CalendarForm {
  const startAt = new Date(event.start_at);
  const endAt = event.end_at ? new Date(event.end_at) : null;
  return {
    entry_type: event.entry_type,
    title: event.title,
    date: getLocalDate(startAt),
    end_date: endAt ? getLocalDate(endAt) : getLocalDate(startAt),
    start_time: formatTimeInput(startAt),
    end_time: endAt ? formatTimeInput(endAt) : "",
    all_day: event.all_day,
    recurrence_frequency: event.recurrence_frequency,
    recurrence_interval: String(event.recurrence_interval || 1),
    recurrence_until: event.recurrence_until
      ? getLocalDate(new Date(event.recurrence_until))
      : "",
    location: event.location ?? "",
    description: event.description ?? "",
    group_id: event.group_id ? String(event.group_id) : "",
    cycle_training_days: String(event.cycle_training_days ?? 2),
    cycle_rest_days: String(event.cycle_rest_days ?? 1),
    training_plan_ids: getCalendarTrainingPlanIds(event).map(String),
  };
}

function daysUntil(dateValue?: string | null) {
  if (!dateValue) {
    return Number.POSITIVE_INFINITY;
  }
  const today = new Date(`${getLocalDate()}T00:00:00`);
  const target = new Date(`${dateValue}T00:00:00`);
  return Math.ceil((target.getTime() - today.getTime()) / 86_400_000);
}

function getInventoryStatus(item: InventoryItem, lowStockFoodIds: ReadonlySet<number>): {
  status: InventoryStatus;
  label: string;
} {
  const expiryDistance = daysUntil(item.expiry_date);
  if (expiryDistance < 0) {
    return { status: "expired", label: "Abgelaufen" };
  }
  if (expiryDistance <= 7) {
    return { status: "expiring", label: "Laeuft bald ab" };
  }
  if (item.food_id != null ? lowStockFoodIds.has(item.food_id) : item.minimum_quantity > 0 && item.quantity < item.minimum_quantity) {
    return { status: "low", label: "Niedrig" };
  }
  return { status: "ok", label: "OK" };
}

function formatDueDateWithDistance(value?: string | null) {
  if (!value) {
    return "-";
  }

  const distance = daysUntil(value);
  if (!Number.isFinite(distance)) {
    return value;
  }

  let distanceLabel = "";
  if (distance < 0) {
    distanceLabel = `seit ${formatNumber(Math.abs(distance), 0)} Tagen`;
  } else if (distance === 0) {
    distanceLabel = "heute";
  } else if (distance === 1) {
    distanceLabel = "morgen";
  } else if (distance < 31) {
    distanceLabel = `in ${formatNumber(distance, 0)} Tagen`;
  } else if (distance < 62) {
    distanceLabel = "in einem Monat";
  } else {
    distanceLabel = `in ${formatNumber(Math.round(distance / 30), 0)} Monaten`;
  }

  return (
    <>
      {value} <span className="due-distance">{distanceLabel}</span>
    </>
  );
}

const inventoryColumnStorageKey = "heim-erp-inventory-visible-columns";
const trainingSessionDraftStorageKey = "heim-erp-training-session-draft-v1";
const userIdStorageKey = "heim-erp-user-id";

function readStoredValue(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStoredValue(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Home Assistant ingress may run in a constrained iframe without storage.
  }
}

function isStoredTrainingSessionForm(value: unknown): value is TrainingSessionForm {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const form = value as Partial<TrainingSessionForm>;
  const alternatives = form.alternative_exercises;
  return (
    typeof form.plan_id === "string" &&
    typeof form.date === "string" &&
    (alternatives === undefined ||
      (typeof alternatives === "object" && alternatives !== null &&
        !Array.isArray(alternatives) &&
        Object.entries(alternatives).every(
          ([id, value]) => /^[1-9]\d*$/.test(id) &&
            (value === null || (typeof value === "string" && value.length <= 200) ||
              (typeof value === "number" && Number.isSafeInteger(value) && value > 0)),
        ))) &&
    ((form.calendar_event_id == null && form.calendar_occurrence_start_at == null) ||
      (Number.isInteger(form.calendar_event_id) && Number(form.calendar_event_id) > 0 &&
        typeof form.calendar_occurrence_start_at === "string" &&
        Number.isFinite(new Date(form.calendar_occurrence_start_at).getTime()))) &&
    Array.isArray(form.sets) &&
    form.sets.every(
      (set) =>
        typeof set === "object" &&
        set !== null &&
        typeof (set as Partial<TrainingSetForm>).exercise_id === "string" &&
        typeof (set as Partial<TrainingSetForm>).set_index === "string" &&
        typeof (set as Partial<TrainingSetForm>).weight_kg === "number" &&
        typeof (set as Partial<TrainingSetForm>).reps === "string" &&
        typeof (set as Partial<TrainingSetForm>).notes === "string",
    )
  );
}

function readStoredTrainingSessionDraft(key: string) {
  const stored = readStoredValue(key);
  if (!stored) {
    return null;
  }

  try {
    const parsed = JSON.parse(stored);
    return isStoredTrainingSessionForm(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function formatPrimaryServingConversion(
  productUnit: string,
  item: Pick<InventoryItem | Food, "serving_size" | "serving_unit" | "brand" | "category">,
) {
  const preparedGramConversion = item.brand === "Zubereitet" && item.category === "Gericht"
    && normalizedUnitName(productUnit) === "portion" && normalizedUnitName(item.serving_unit) === "g";
  const mainQuantity = preparedGramConversion
    ? formatNumber(item.serving_size, 0)
    : formatFractionalQuantity(item.serving_size);
  return `1 ${productUnit} = ${mainQuantity} ${item.serving_unit}`;
}

function formatServingConversion(
  productUnit: string,
  item: Parameters<typeof formatPrimaryServingConversion>[1] & {
    conversions?: Array<Pick<Food["conversions"][number], "quantity" | "unit" | "target_unit">>;
  },
) {
  const conversions = (item.conversions ?? []).filter((conversion) => conversion.quantity > 0 && conversion.unit.trim());
  const extraConversions = conversions.filter((conversion) => !conversion.target_unit)
    .map((conversion) => `${formatFractionalQuantity(conversion.quantity)} ${conversion.unit}`);
  const fixedConversions = conversions.filter((conversion) => conversion.target_unit)
    .map((conversion) => `1 ${conversion.unit} = ${formatFractionalQuantity(conversion.quantity)} ${conversion.target_unit}`);
  const primaryConversion = [formatPrimaryServingConversion(productUnit, item), ...extraConversions].join(" = ");
  return [primaryConversion, ...fixedConversions].join(" · ");
}

function createProductGroupPayload(form: ProductGroupForm): ProductGroupCreate {
  return {
    name: form.name,
    priority: optionalNumber(form.priority) ?? 0,
    default_expiry_days: optionalInteger(form.default_expiry_days),
    default_storage_location: optionalText(form.default_storage_location),
  };
}

function createProductUnitPayload(form: ProductUnitForm): ProductUnitCreate {
  const quantity = optionalNumber(form.default_conversion_quantity);
  const unit = optionalText(form.default_conversion_unit);
  if (quantity !== null && (!Number.isFinite(quantity) || quantity <= 0)) {
    throw new Error("Die Standardmenge muss größer als 0 sein.");
  }
  if ((quantity === null) !== (unit === null)) {
    throw new Error("Bitte Menge und Umrechnungseinheit gemeinsam angeben.");
  }
  return {
    name: form.name,
    default_conversion_quantity: quantity,
    default_conversion_unit: unit,
  };
}

const inventoryColumnDefinitions: InventoryColumnDefinition[] = [
  {
    key: "product_group",
    label: "Produktgruppe",
    render: (item) => item.product_group?.name ?? item.category ?? "-",
  },
  {
    key: "quantity",
    label: "Menge",
    render: (item) => `${formatFractionalQuantity(item.quantity)} ${item.unit}`,
  },
  {
    key: "conversion",
    label: "Umrechnung",
    render: (item) =>
      formatServingConversion(item.unit, {
        ...item,
        conversions: item.food?.conversions ?? [],
      }),
  },
  {
    key: "minimum_quantity",
    label: "Minimum",
    render: (item, context) => item.food
      ? `${formatFractionalQuantity(item.food.minimum_quantity)} ${productUnitNameForFood(item.food, context.productUnits)}`
      : `${formatFractionalQuantity(item.minimum_quantity)} ${item.unit}`,
  },
  {
    key: "purchase_date",
    label: "Einlagerung",
    render: (item) => formatDate(item.purchase_date),
  },
  {
    key: "expiry_days",
    label: "Haltbarkeit",
    render: (item) =>
      item.expiry_days === null || item.expiry_days === undefined
        ? "-"
        : `${formatNumber(item.expiry_days, 0)} Tage`,
  },
  {
    key: "expiry_date",
    label: "Naechstes Faelligkeitsdatum",
    render: (item) => formatDueDateWithDistance(item.expiry_date),
  },
  {
    key: "price",
    label: "Preis",
    render: (item) => formatCurrency(item.price),
  },
  {
    key: "brand",
    label: "Marke",
    render: (item) => item.brand ?? "-",
  },
  {
    key: "calories",
    label: "kcal / 100g",
    render: (item) => `${formatNumber(item.calories_per_100g, 0)} kcal`,
  },
  {
    key: "protein",
    label: "Protein",
    render: (item) => `${formatNumber(item.protein_per_100g)} g`,
  },
  {
    key: "fat",
    label: "Fett",
    render: (item) => `${formatNumber(item.fat_per_100g)} g`,
  },
  {
    key: "carbs",
    label: "KH",
    render: (item) => `${formatNumber(item.carbs_per_100g)} g`,
  },
  {
    key: "status",
    label: "Status",
    render: (item, context) => {
      const status = getInventoryStatus(item, context.lowStockFoodIds);
      return <StatusBadge status={status.status} label={status.label} />;
    },
  },
];

const defaultInventoryColumnKeys = inventoryColumnDefinitions.map(
  (column) => column.key,
);

function getInitialInventoryVisibleColumns(): InventoryColumnKey[] {
  try {
    const storedValue = readStoredValue(inventoryColumnStorageKey);
    if (!storedValue) {
      return defaultInventoryColumnKeys;
    }

    const parsedValue = JSON.parse(storedValue);
    if (!Array.isArray(parsedValue)) {
      return defaultInventoryColumnKeys;
    }

    const allowedColumns = new Set<InventoryColumnKey>(
      defaultInventoryColumnKeys,
    );
    const visibleColumns = parsedValue.filter(
      (key): key is InventoryColumnKey => allowedColumns.has(key),
    );
    return parsedValue.length === 0 || visibleColumns.length > 0
      ? visibleColumns
      : defaultInventoryColumnKeys;
  } catch {
    return defaultInventoryColumnKeys;
  }
}

function createInventoryFormFromItem(item: InventoryItem): InventoryForm {
  return {
    expected_updated_at: item.updated_at,
    food_id: toFormValue(item.food_id ?? item.food?.id),
    food_query: item.food ? formatFoodSuggestionLabel(item.food) : item.name,
    name: item.name,
    emoji: item.emoji || defaultInventoryEmoji,
    brand: item.brand ?? "",
    category: item.category ?? item.product_group?.name ?? "",
    quantity: formatFractionalQuantity(item.quantity),
    unit: item.unit,
    minimum_quantity: formatFractionalQuantity(item.minimum_quantity),
    storage_location: item.storage_location ?? "",
    expiry_days: toFormValue(item.expiry_days),
    purchase_date: item.purchase_date ?? getLocalDate(),
    price: toFormValue(item.price),
    barcode: item.barcode ?? "",
    image_path: item.image_path ?? "",
    notes: item.notes ?? "",
    product_group_id: toFormValue(item.product_group_id ?? item.product_group?.id),
    product_unit_id: toFormValue(item.product_unit_id ?? item.product_unit?.id),
    serving_size: toFormValue(item.serving_size),
    serving_unit: item.serving_unit,
    calories_per_100g: toFormValue(item.calories_per_100g),
    protein_per_100g: toFormValue(item.protein_per_100g),
    fat_per_100g: toFormValue(item.fat_per_100g),
    carbs_per_100g: toFormValue(item.carbs_per_100g),
  };
}

function createInventoryFormFromFood(
  food: Food,
  productGroups: ProductGroup[],
  productUnits: ProductUnit[],
): InventoryForm {
  const productGroup = food.product_group_id
    ? productGroups.find((group) => group.id === food.product_group_id) ?? null
    : null;
  const productUnit = food.product_unit_id
    ? productUnits.find((unit) => unit.id === food.product_unit_id) ?? null
    : null;
  const storageLocation =
    food.storage_location?.trim() ||
    productGroup?.default_storage_location?.trim() ||
    "";

  return {
    expected_updated_at: "",
    food_id: toFormValue(food.id),
    food_query: formatFoodSuggestionLabel(food),
    name: food.name,
    emoji: food.emoji || defaultInventoryEmoji,
    brand: food.brand ?? "",
    category: food.category ?? productGroup?.name ?? "",
    quantity: "1",
    unit: productUnit?.name ?? food.serving_unit ?? "pcs",
    minimum_quantity: formatFractionalQuantity(food.minimum_quantity ?? 0),
    storage_location: storageLocation,
    expiry_days: toFormValue(food.expiry_days ?? productGroup?.default_expiry_days),
    purchase_date: food.purchase_date ?? getLocalDate(),
    price: toFormValue(food.price),
    barcode: food.barcode ?? "",
    image_path: "",
    notes: "",
    product_group_id: toFormValue(food.product_group_id),
    product_unit_id: toFormValue(food.product_unit_id),
    serving_size: toFormValue(food.serving_size),
    serving_unit: food.serving_unit,
    calories_per_100g: toFormValue(food.calories_per_100g),
    protein_per_100g: toFormValue(food.protein_per_100g),
    fat_per_100g: toFormValue(food.fat_per_100g),
    carbs_per_100g: toFormValue(food.carbs_per_100g),
  };
}

function createInventoryPayload(
  form: InventoryForm,
  productGroups: ProductGroup[],
  foods: Food[],
  productUnits: ProductUnit[],
) {
  const food = foods.find((item) => String(item.id) === form.food_id);
  const selectedProductGroup = productGroups.find(
    (group) => String(group.id) === form.product_group_id,
  );
  return {
    food_id: optionalNumber(form.food_id),
    name: form.name,
    emoji: form.emoji.trim() || defaultInventoryEmoji,
    brand: optionalText(form.brand),
    category: optionalText(form.category) ?? selectedProductGroup?.name ?? null,
    quantity: parseInventoryQuantity(form.quantity, "Menge"),
    unit: form.unit,
    minimum_quantity: parseInventoryQuantity(
      form.minimum_quantity,
      "Mindestbestand",
    ),
    storage_location: optionalText(form.storage_location),
    expiry_days: optionalInteger(form.expiry_days),
    purchase_date: form.purchase_date,
    price: optionalNumber(form.price),
    barcode: optionalText(form.barcode),
    image_path: optionalText(form.image_path),
    notes: optionalText(form.notes),
    product_group_id: optionalNumber(form.product_group_id),
    product_unit_id: food
      ? productUnits.find((unit) => normalizedUnitName(unit.name) === normalizedUnitName(form.unit))?.id ?? null
      : optionalNumber(form.product_unit_id),
    serving_size: food?.serving_size ?? toNumber(form.serving_size, 100),
    serving_unit: food?.serving_unit ?? form.serving_unit,
    calories_per_100g: food?.calories_per_100g ?? toNumber(form.calories_per_100g),
    protein_per_100g: food?.protein_per_100g ?? toNumber(form.protein_per_100g),
    fat_per_100g: food?.fat_per_100g ?? toNumber(form.fat_per_100g),
    carbs_per_100g: food?.carbs_per_100g ?? toNumber(form.carbs_per_100g),
  };
}

function createFoodFormFromFood(food: Food): FoodForm {
  return {
    name: food.name,
    emoji: food.emoji || defaultFoodEmoji,
    brand: food.brand ?? "",
    category: food.category ?? "",
    storage_location: food.storage_location ?? "",
    product_group_id: toFormValue(food.product_group_id),
    product_unit_id: toFormValue(food.product_unit_id),
    minimum_quantity: formatFractionalQuantity(food.minimum_quantity ?? 0),
    barcodes: foodBarcodes(food).length ? foodBarcodes(food) : [""],
    purchase_date: food.purchase_date ?? getLocalDate(),
    expiry_days: toFormValue(food.expiry_days),
    price: toFormValue(food.price),
    serving_size: toFormValue(food.serving_size),
    serving_unit: food.serving_unit,
    conversions: (food.conversions ?? []).map((conversion) => ({
      source_unit: conversion.target_unit ? conversion.unit : "",
      quantity: toFormValue(conversion.quantity),
      unit: conversion.target_unit ?? conversion.unit,
    })),
    calories_per_100g: toFormValue(food.calories_per_100g),
    protein_per_100g: toFormValue(food.protein_per_100g),
    fat_per_100g: toFormValue(food.fat_per_100g),
    carbs_per_100g: toFormValue(food.carbs_per_100g),
    fiber_per_100g: toFormValue(food.fiber_per_100g ?? 0),
    sugar_per_100g: toFormValue(food.sugar_per_100g ?? 0),
    caffeine_mg_per_100g: toFormValue(food.caffeine_mg_per_100g),
  };
}

function createFoodPayload(form: FoodForm, productUnits: ProductUnit[]) {
  const barcodes = normalizeBarcodes(form.barcodes);
  const primaryUnit = productUnits.find((unit) => String(unit.id) === form.product_unit_id)?.name ?? form.serving_unit;
  return {
    name: form.name,
    emoji: form.emoji.trim() || defaultFoodEmoji,
    brand: optionalText(form.brand),
    category: optionalText(form.category),
    storage_location: optionalText(form.storage_location),
    product_group_id: optionalNumber(form.product_group_id),
    product_unit_id: optionalNumber(form.product_unit_id),
    minimum_quantity: toQuantityNumber(form.minimum_quantity, 0),
    barcode: barcodes[0] ?? null,
    barcodes,
    purchase_date: form.purchase_date,
    expiry_days: optionalInteger(form.expiry_days),
    price: optionalNumber(form.price),
    serving_size: toNumber(form.serving_size, 100),
    serving_unit: form.serving_unit,
    conversions: form.conversions.flatMap<FoodConversionCreate>((conversion) => {
      const sourceUnit = conversion.source_unit.trim();
      const targetUnit = conversion.unit.trim();
      if (!sourceUnit && !targetUnit) return [];
      const quantity = toQuantityNumber(conversion.quantity, 0);
      if (!targetUnit || !(quantity > 0)) {
        throw new Error("Bitte eine positive Menge und eine Zieleinheit für die Umrechnung eingeben.");
      }
      if (!sourceUnit || normalizedUnitName(sourceUnit) === normalizedUnitName(primaryUnit)) {
        return [{ quantity, unit: targetUnit, target_unit: null }];
      }
      return [{ quantity, unit: sourceUnit, target_unit: targetUnit }];
    }),
    calories_per_100g: toNumber(form.calories_per_100g),
    protein_per_100g: toNumber(form.protein_per_100g),
    fat_per_100g: toNumber(form.fat_per_100g),
    carbs_per_100g: toNumber(form.carbs_per_100g),
    fiber_per_100g: toNumber(form.fiber_per_100g),
    sugar_per_100g: toNumber(form.sugar_per_100g),
    caffeine_mg_per_100g: optionalNumber(form.caffeine_mg_per_100g),
  };
}

function createRecipeFormFromRecipe(recipe: Recipe): RecipeForm {
  return {
    cook_time_minutes: toFormValue(recipe.cook_time_minutes),
    description: recipe.description ?? "",
    emoji: recipe.emoji || defaultRecipeEmoji,
    image_path: recipe.image_path ?? "",
    instructions: recipe.instructions ?? "",
    name: recipe.name,
    prep_time_minutes: toFormValue(recipe.prep_time_minutes),
    servings: formatFractionalQuantity(recipe.servings),
    spices: recipe.spices ?? [],
    tags: formatRecipeTags(recipe.tags),
  };
}

function createRecipePayload(form: RecipeForm) {
  return {
    cook_time_minutes: optionalInteger(form.cook_time_minutes),
    description: optionalText(form.description),
    emoji: form.emoji.trim() || defaultRecipeEmoji,
    image_path: recipeImageUpdate(form.image_path),
    instructions: optionalText(form.instructions),
    name: form.name,
    prep_time_minutes: optionalInteger(form.prep_time_minutes),
    servings: toQuantityNumber(form.servings, 1),
    spices: form.spices.map((spice) => spice.trim()).filter(Boolean),
    tags: parseRecipeTags(form.tags),
  };
}

function parseRecipeTags(value: string) {
  const seen = new Set<string>();
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => {
      const key = tag.toLowerCase();
      if (!key || seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
}

function formatRecipeTags(tags?: string[] | null) {
  return (tags ?? []).join(", ");
}

function getMealLogDate(mealLog: MealLog) {
  return getLocalDate(new Date(mealLog.eaten_at));
}

function getMealLogTime(mealLog: MealLog) {
  return formatTimeInput(new Date(mealLog.eaten_at));
}

function getMealLogTitle(mealLog: MealLog) {
  return mealLog.food?.name ?? mealLog.recipe?.name ?? mealLog.quick_add_name ?? "Mahlzeit";
}

function getMealLogTargetId(mealLog: MealLog) {
  return mealLog.food_id ?? mealLog.recipe_id ?? null;
}

function mealPrepSelectionValueFromLog(mealLog?: MealLog | null) {
  if (!mealLog) {
    return "";
  }
  if (mealLog.food_id !== null && mealLog.food_id !== undefined) {
    return `food:${mealLog.food_id}`;
  }
  if (mealLog.recipe_id !== null && mealLog.recipe_id !== undefined) {
    return `recipe:${mealLog.recipe_id}`;
  }
  return "";
}

function parseMealPrepSelectionValue(value: string) {
  const [kind, rawId] = value.split(":");
  const id = Number(rawId);
  if ((kind !== "food" && kind !== "recipe") || !Number.isFinite(id) || id <= 0) {
    return null;
  }
  return { id, kind };
}

function wholePreparedServingCount(result: RecipePrepareResult | null) {
  const quantity = result
    ? normalizeFractionalQuantityValue(result.prepared_quantity)
    : 0;
  return Number.isFinite(quantity) ? Math.max(0, Math.floor(quantity)) : 0;
}

function createMealFormFromLog(mealLog: MealLog): MealForm {
  const isQuickAdd = Boolean(mealLog.quick_add_name);
  return {
    kind: isQuickAdd
      ? "quick"
      : mealLog.food_id !== null && mealLog.food_id !== undefined
        ? "food"
        : "recipe",
    target_id: toFormValue(getMealLogTargetId(mealLog)),
    quantity: formatFractionalQuantity(mealLog.quantity),
    unit: mealLog.unit,
    meal_type: mealLog.meal_type ?? "",
    date: getMealLogDate(mealLog),
    time: getMealLogTime(mealLog),
    notes: mealLog.notes ?? "",
    quick_name: mealLog.quick_add_name ?? "",
    quick_calories: toFormValue(mealLog.quick_calories),
    quick_protein: toFormValue(mealLog.quick_protein),
    quick_fat: toFormValue(mealLog.quick_fat),
    quick_carbs: toFormValue(mealLog.quick_carbs),
  };
}

function splitRecipeSteps(instructions?: string | null) {
  return (instructions ?? "")
    .split(/\r?\n/)
    .map((step) => step.trim())
    .filter(Boolean);
}

function joinRecipeSteps(steps: string[]) {
  return steps.join("\n");
}

function getStoredUserId() {
  const stored = readStoredValue(userIdStorageKey);
  const parsed = stored ? Number(stored) : 1;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export default function App() {
  const [activePage, setActivePage] = useState<Page>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [ingressFocusResetTick, setIngressFocusResetTick] = useState(0);
  const [masterDataOpen, setMasterDataOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeMasterDataTab, setActiveMasterDataTab] =
    useState<MasterDataTab>("foods");
  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [foods, setFoods] = useState<Food[]>([]);
  const [productGroups, setProductGroups] = useState<ProductGroup[]>([]);
  const [productUnits, setProductUnits] = useState<ProductUnit[]>([]);
  const [storageLocations, setStorageLocations] = useState<StorageLocation[]>(
    [],
  );
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [mealLogs, setMealLogs] = useState<MealLog[]>([]);
  const [weightEntries, setWeightEntries] = useState<WeightEntry[]>([]);
  const [trainingPlans, setTrainingPlans] = useState<TrainingPlan[]>([]);
  const [trainingExerciseDefinitions, setTrainingExerciseDefinitions] = useState<TrainingExerciseDefinition[]>([]);
  const [trainingSessions, setTrainingSessions] = useState<TrainingSession[]>([]);
  const [shoppingList, setShoppingList] = useState<ShoppingListItem[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [icsSnapshot, setIcsSnapshot] = useState<{
    sessionKey: string;
    timezone: string;
    events: CalendarEvent[];
  } | null>(null);
  const [icsError, setIcsError] = useState("");
  const [calendarTimezone, setCalendarTimezone] = useState(() => readStoredValue("noko.calendar.icsTimezone") || "Europe/Berlin");
  const [calendarGroups, setCalendarGroups] = useState<CalendarGroup[]>([]);
  const [warnings, setWarnings] = useState<InventoryWarnings>({
    low_stock: [],
    expiring_soon: [],
    expired: [],
  });
  const [nutrition, setNutrition] = useState<NutritionDay>(emptyNutrition);
  const [selectedDate, setSelectedDate] = useState(getLocalDate());
  const [calendarDate, setCalendarDate] = useState(getLocalDate());
  const [calendarView, setCalendarView] = useState<CalendarView>("month");
  const [initialCalendarOccurrenceKey, setInitialCalendarOccurrenceKey] = useState<string | null>(null);
  const [hiddenCalendarGroupIds, setHiddenCalendarGroupIds] = useState<number[]>([]);
  const [userId, setUserId] = useState(getStoredUserId);
  const [session, setSession] = useState<SessionInfo | null>(null);
  const loadGeneration = useRef(0);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const [inventorySearch, setInventorySearch] = useState("");
  const [inventoryCategory, setInventoryCategory] = useState("all");
  const [inventoryStatus, setInventoryStatus] = useState("all");
  const [inventoryForm, setInventoryForm] =
    useState<InventoryForm>(createInitialInventoryForm);
  const [editingInventoryItemId, setEditingInventoryItemId] = useState<
    number | null
  >(null);
  const [inventoryCreateOpen, setInventoryCreateOpen] = useState(false);
  const [inventoryRemoval, setInventoryRemoval] = useState<{
    item: InventoryItem;
    expectedUpdatedAt: string;
  } | null>(null);
  const inventoryDecreaseInFlight = useRef(false);
  const [inventoryDecreaseBusy, setInventoryDecreaseBusy] = useState(false);
  const [productGroupForm, setProductGroupForm] = useState<ProductGroupForm>(
    initialProductGroupForm,
  );
  const [productUnitForm, setProductUnitForm] = useState<ProductUnitForm>(
    initialProductUnitForm,
  );
  const [foodForm, setFoodForm] = useState<FoodForm>(createInitialFoodForm);
  const [storageLocationForm, setStorageLocationForm] =
    useState<StorageLocationForm>(initialStorageLocationForm);
  const [masterProductGroupForm, setMasterProductGroupForm] =
    useState<ProductGroupForm>(initialProductGroupForm);
  const [masterProductUnitForm, setMasterProductUnitForm] =
    useState<ProductUnitForm>(initialProductUnitForm);
  const [editingFoodId, setEditingFoodId] = useState<number | null>(null);
  const [editingStorageLocationId, setEditingStorageLocationId] = useState<
    number | null
  >(null);
  const [editingProductGroupId, setEditingProductGroupId] = useState<
    number | null
  >(null);
  const [editingProductUnitId, setEditingProductUnitId] = useState<
    number | null
  >(null);
  const [recipeForm, setRecipeForm] = useState<RecipeForm>(initialRecipeForm);
  const [editingRecipeId, setEditingRecipeId] = useState<number | null>(null);
  const [recipeEditorOpen, setRecipeEditorOpen] = useState(false);
  const [recipeStepDraft, setRecipeStepDraft] = useState("");
  const [recipeIngredientForms, setRecipeIngredientForms] = useState<
    Record<number, RecipeIngredientForm>
  >({});
  const [pendingRecipeIngredients, setPendingRecipeIngredients] = useState<
    PendingRecipeIngredient[]
  >([]);
  const [recipeNutrition, setRecipeNutrition] = useState<
    Record<number, RecipeNutrition>
  >({});
  const [mealForm, setMealForm] = useState<MealForm>(initialMealForm);
  const [editingMealLogId, setEditingMealLogId] = useState<number | null>(null);
  const [weightForm, setWeightForm] =
    useState<WeightForm>(createInitialWeightForm);
  const [editingWeightEntryId, setEditingWeightEntryId] = useState<number | null>(
    null,
  );
  const [todoForm, setTodoForm] = useState<TodoForm>(initialTodoForm);
  const [editingTodoId, setEditingTodoId] = useState<number | null>(null);
  const [trainingPlanForm, setTrainingPlanForm] =
    useState<TrainingPlanForm>(initialTrainingPlanForm);
  const [editingTrainingPlanId, setEditingTrainingPlanId] = useState<number | null>(
    null,
  );
  const [trainingExerciseForm, setTrainingExerciseForm] =
    useState<TrainingExerciseForm>(initialTrainingExerciseForm);
  const [trainingSessionForm, setTrainingSessionForm] =
    useState<TrainingSessionForm>(
      initialTrainingSessionForm,
    );
  const [trainingScheduleBusy, setTrainingScheduleBusy] = useState(false);
  const trainingScheduleBusyRef = useRef(false);
  const [scrollToTrainingEditor, setScrollToTrainingEditor] = useState(false);
  const trainingEditorRef = useRef<HTMLElement>(null);
  const trainingSessionFormRef = useRef(trainingSessionForm);
  const trainingDraftKey = session
    ? `${trainingSessionDraftStorageKey}:${session.ha_user_id ?? "local"}:${userId}`
    : null;
  const activeDraftKey = useRef<string | null>(null);
  const [shoppingForm, setShoppingForm] =
    useState<ShoppingForm>(initialShoppingForm);
  const [calendarForm, setCalendarForm] = useState<CalendarForm>(
    createCalendarForm,
  );
  const [calendarGroupForm, setCalendarGroupForm] = useState<CalendarGroupForm>(
    initialCalendarGroupForm,
  );
  const [editingCalendarGroupId, setEditingCalendarGroupId] = useState<
    number | null
  >(null);
  const [editingCalendarEventId, setEditingCalendarEventId] = useState<
    number | null
  >(null);
  const [userForm, setUserForm] = useState<UserForm>(initialUserForm);
  const [userSettingsForm, setUserSettingsForm] = useState<UserSettingsForm>(
    initialUserSettingsForm,
  );
  const [csvImportForm, setCsvImportForm] =
    useState<CsvImportForm>(initialCsvImportForm);
  const [csvImportResult, setCsvImportResult] =
    useState<CsvImportResult | null>(null);
  const [csvImportRunning, setCsvImportRunning] = useState(false);
  const [grocyUploadFiles, setGrocyUploadFiles] = useState<File[]>([]);
  const [databaseImportFile, setDatabaseImportFile] = useState<File | null>(null);
  const [databaseTransferRunning, setDatabaseTransferRunning] = useState(false);
  const [databaseTransferResult, setDatabaseTransferResult] =
    useState<DatabaseImportResult | null>(null);
  const [databaseTransferMessage, setDatabaseTransferMessage] = useState("");
  const [recipeActionRunning, setRecipeActionRunning] = useState(false);
  const [recipeTransferMessage, setRecipeTransferMessage] = useState("");
  const recipeActionInFlight = useRef(false);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    const generation = ++loadGeneration.current;
    setLoading(true);
    const errors: string[] = [];
    let access: SessionInfo;
    try {
      access = await getSession();
      if (generation !== loadGeneration.current) return;
      setSession(access);
      if (!access.is_admin) setActivePage((page) => page === "beta" ? "dashboard" : page);
    } catch (error) {
      if (generation !== loadGeneration.current) return;
      setSession(null);
      setApiError(error instanceof Error ? error.message : "Anmeldung fehlgeschlagen");
      setLoading(false);
      return;
    }
    if (!access.is_admin && access.user_id === null) {
      setLoading(false);
      return;
    }
    // A restore can change profile IDs. Resolve against the freshly loaded
    // profiles before issuing any profile-specific requests.
    let availableUsers: User[];
    try {
      availableUsers = await getUsers();
    } catch (error) {
      if (generation !== loadGeneration.current) return;
      setApiError(error instanceof Error ? error.message : "Profile konnten nicht geladen werden");
      setLoading(false);
      return;
    }
    if (generation !== loadGeneration.current) return;
    setUsers(availableUsers);
    const effectiveUserId = resolveProfileId(availableUsers, userId, access);
    if (effectiveUserId === null) {
      setNutrition({ ...emptyNutrition, date: selectedDate });
      setWeightEntries([]);
      setTrainingPlans([]);
      setTrainingExerciseDefinitions([]);
      setTrainingSessions([]);
      setApiError("Kein zugeordnetes Profil vorhanden. Bitte ein Profil anlegen oder die Zuordnung pruefen.");
      setLoading(false);
      return;
    }
    if (effectiveUserId !== userId) {
      setNutrition({ ...emptyNutrition, date: selectedDate, user_id: effectiveUserId });
      setUserId(effectiveUserId);
      return; // The changed selection triggers a fresh load with the valid ID.
    }

    async function load<T>(promise: Promise<T>, apply: (value: T) => void) {
      try {
        const value = await promise;
        if (generation === loadGeneration.current) apply(value);
      } catch (error) {
        errors.push(error instanceof Error ? error.message : "API-Fehler");
      }
    }

    await Promise.all([
      load(getDashboardSummary(), setDashboard),
      load(getInventory(), setInventory),
      load(getFoods(), setFoods),
      load(getProductGroups(), setProductGroups),
      load(getProductUnits(), setProductUnits),
      load(getStorageLocations(), setStorageLocations),
      load(getRecipes(), setRecipes),
      load(getMealLogs(), setMealLogs),
      load(getWeightEntries(500, effectiveUserId), setWeightEntries),
      load(getTrainingPlans(500, effectiveUserId), setTrainingPlans),
      load(getAllTrainingExerciseDefinitions(effectiveUserId), setTrainingExerciseDefinitions),
      load(getAllTrainingSessions(effectiveUserId), setTrainingSessions),
      load(getShoppingList(), setShoppingList),
      load(getCalendarEvents(), setCalendarEvents),
      load(getCalendarGroups(), setCalendarGroups),
      load(getInventoryWarnings(7), setWarnings),
      load(getNutritionDay(effectiveUserId, selectedDate), setNutrition),
    ]);

    if (generation !== loadGeneration.current) return;
    setApiError(errors.length > 0 ? errors[0] : null);
    setLoading(false);
  }, [selectedDate, userId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(watchSearchViewport, []);

  useEffect(() => {
    let lastResetAt = 0;

    function resetIngressInteractionState() {
      const now = window.performance.now();
      if (now - lastResetAt < 160) {
        return;
      }
      lastResetAt = now;
      setMobileMenuOpen(false);
      setIngressFocusResetTick((tick) => tick + 1);
      requestAnimationFrame(() => {
        document.documentElement.style.setProperty(
          "--noko-viewport-width",
          `${window.innerWidth}px`,
        );
        document.documentElement.style.setProperty(
          "--noko-viewport-height",
          `${window.innerHeight}px`,
        );
      });
    }

    function focusInputTarget(event: Event) {
      const target = event.target;
      if (target instanceof HTMLInputElement && target.closest("[data-search-region]")) return;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLSelectElement ||
        target instanceof HTMLTextAreaElement
      ) {
        target.focus({ preventScroll: true });
      }
    }

    function resetIngressInteractionStateFromTouch(event: Event) {
      const target = event.target;
      if (
        target instanceof Element &&
        (target.closest(".sidebar") || target.closest(".mobile-app-bar"))
      ) {
        return;
      }
      resetIngressInteractionState();
    }

    window.addEventListener("focus", resetIngressInteractionState);
    window.addEventListener("pageshow", resetIngressInteractionState);
    window.addEventListener("resize", resetIngressInteractionState);
    window.visualViewport?.addEventListener("resize", resetIngressInteractionState);
    document.addEventListener("pointerdown", focusInputTarget, true);
    document.addEventListener("touchstart", resetIngressInteractionStateFromTouch, {
      capture: true,
      passive: true,
    });

    return () => {
      window.removeEventListener("focus", resetIngressInteractionState);
      window.removeEventListener("pageshow", resetIngressInteractionState);
      window.removeEventListener("resize", resetIngressInteractionState);
      window.visualViewport?.removeEventListener(
        "resize",
        resetIngressInteractionState,
      );
      document.removeEventListener("pointerdown", focusInputTarget, true);
      document.removeEventListener(
        "touchstart",
        resetIngressInteractionStateFromTouch,
        true,
      );
    };
  }, []);

  useEffect(() => {
    writeStoredValue(userIdStorageKey, String(userId));
    setMealForm(initialMealForm);
    setEditingMealLogId(null);
    setWeightForm(createInitialWeightForm());
    setEditingWeightEntryId(null);
    setTodoForm(initialTodoForm);
    setEditingTodoId(null);
    setTrainingPlanForm(initialTrainingPlanForm);
    setEditingTrainingPlanId(null);
    setTrainingExerciseForm(initialTrainingExerciseForm);
    setWeightEntries([]);
    setTrainingPlans([]);
    setTrainingExerciseDefinitions([]);
    setTrainingSessions([]);
  }, [userId]);

  useEffect(() => {
    if (trainingPlans.length === 0) {
      return;
    }

    const selectedPlan =
      trainingPlans.find((plan) => String(plan.id) === trainingSessionForm.plan_id) ??
      trainingPlans[0];
    if (String(selectedPlan.id) !== trainingSessionForm.plan_id) {
      setTrainingSessionForm(createTrainingSessionFormForPlan(selectedPlan));
    }
    if (
      !trainingExerciseForm.plan_id ||
      !trainingPlans.some((plan) => String(plan.id) === trainingExerciseForm.plan_id)
    ) {
      setTrainingExerciseForm((form) => ({
        ...form,
        plan_id: String(selectedPlan.id),
      }));
    }
  }, [
    trainingExerciseForm.plan_id,
    trainingPlans,
    trainingSessionForm.plan_id,
  ]);

  useLayoutEffect(() => {
    if (!scrollToTrainingEditor || activePage !== "training" || !trainingEditorRef.current) return;
    trainingEditorRef.current.scrollIntoView({ block: "start" });
    setScrollToTrainingEditor(false);
  }, [activePage, scrollToTrainingEditor]);

  useEffect(() => {
    if (activeDraftKey.current !== trainingDraftKey) {
      if (activeDraftKey.current) {
        writeStoredValue(activeDraftKey.current, JSON.stringify(trainingSessionFormRef.current));
      }
      activeDraftKey.current = trainingDraftKey;
      const restored = (trainingDraftKey && readStoredTrainingSessionDraft(trainingDraftKey)) || initialTrainingSessionForm;
      trainingSessionFormRef.current = restored;
      setTrainingSessionForm(restored);
      return;
    }
    trainingSessionFormRef.current = trainingSessionForm;
    if (trainingDraftKey) writeStoredValue(trainingDraftKey, JSON.stringify(trainingSessionForm));
  }, [trainingSessionForm, trainingDraftKey]);

  useEffect(() => {
    function persistTrainingDraft() {
      if (activeDraftKey.current) writeStoredValue(activeDraftKey.current, JSON.stringify(trainingSessionFormRef.current));
    }

    function persistTrainingDraftOnHide() {
      if (document.visibilityState === "hidden") {
        persistTrainingDraft();
      }
    }

    document.addEventListener("visibilitychange", persistTrainingDraftOnHide);
    window.addEventListener("pagehide", persistTrainingDraft);
    return () => {
      document.removeEventListener("visibilitychange", persistTrainingDraftOnHide);
      window.removeEventListener("pagehide", persistTrainingDraft);
    };
  }, []);

  const activeUser = useMemo(
    () => users.find((user) => user.id === userId) ?? null,
    [userId, users],
  );

  useEffect(() => {
    setUserSettingsForm(userPreferencesFromUser(activeUser));
  }, [activeUser]);

  const positiveInventory = useMemo(
    () => inventory.filter((item) => item.quantity > 0),
    [inventory],
  );

  const lowStockFoodIds = useMemo(
    () => new Set(warnings.low_stock.map((stock) => stock.food_id)),
    [warnings.low_stock],
  );

  const filteredInventory = useMemo(() => {
    return positiveInventory.filter((item) => {
      const status = getInventoryStatus(item, lowStockFoodIds).status;
      const productGroupName = item.product_group?.name ?? item.category ?? "";
      const matchesSearch = `${item.name} ${item.brand ?? ""} ${productGroupName} ${
        item.storage_location ?? ""
      } ${item.barcode ?? ""} ${item.food ? foodBarcodes(item.food).join(" ") : ""}`
        .toLowerCase()
        .includes(inventorySearch.toLowerCase());
      const matchesCategory =
        inventoryCategory === "all" ||
        productGroupName === inventoryCategory ||
        item.category === inventoryCategory;
      const matchesStatus =
        inventoryStatus === "all" || status === inventoryStatus;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [inventoryCategory, inventorySearch, inventoryStatus, positiveInventory, lowStockFoodIds]);

  const inventoryCategories = useMemo(() => {
    return Array.from(
      new Set([
        ...productGroups.map((group) => group.name),
        ...positiveInventory
          .map((item) => item.product_group?.name ?? item.category)
          .filter(Boolean),
      ]),
    ) as string[];
  }, [positiveInventory, productGroups]);

  useEffect(() => {
    writeStoredValue("noko.calendar.icsTimezone", calendarTimezone);
  }, [calendarTimezone]);

  const icsSessionKey = session && (session.is_admin || session.user_id !== null)
    ? JSON.stringify([session.ha_user_id, session.user_id, session.is_admin])
    : null;
  const icsSourcesById = useMemo(
    () => new Map(calendarEvents.filter((event) => event.is_ics).map((event) => [event.id, event])),
    [calendarEvents],
  );
  const [icsRangeStart, icsRangeEnd] = useMemo(() => {
    const dates = getVisibleCalendarDates(calendarView, calendarDate);
    return [getLocalDate(dates[0]), getLocalDate(addDays(dates[dates.length - 1], 1))];
  }, [calendarView, calendarDate]);
  const icsToday = getLocalDate();

  useEffect(() => {
    setIcsError("");
    if (!icsSessionKey || icsSourcesById.size === 0) {
      setIcsSnapshot(null);
      return;
    }
    const controller = new AbortController();
    const ranges = [[icsRangeStart, icsRangeEnd]];
    if (icsToday < icsRangeStart || icsToday >= icsRangeEnd) {
      ranges.push([icsToday, getLocalDate(addDays(dateFromLocalValue(icsToday), 1))]);
    }
    void Promise.all(ranges.map(([start, end]) => getIcsOccurrences(`${start}T00:00:00`, `${end}T00:00:00`, calendarTimezone, controller.signal)))
      .then((results) => {
        if (!controller.signal.aborted) {
          const unique = new Map(results.flat().map((event) => [`${event.id}:${event.ics_occurrence_start_utc ?? event.start_at}`, event]));
          setIcsSnapshot({ sessionKey: icsSessionKey, timezone: calendarTimezone, events: [...unique.values()] });
        }
      }).catch((error) => {
        if (!controller.signal.aborted) setIcsError(error instanceof Error ? error.message : "ICS-Termine konnten nicht geladen werden.");
      });
    return () => controller.abort();
  }, [icsSourcesById, icsRangeStart, icsRangeEnd, icsToday, icsSessionKey, calendarTimezone]);

  const calendarVisibleEvents = useMemo(() => {
    const visible = calendarEvents.filter((event) => event.entry_type !== "task" && !event.is_ics);
    if (!icsSnapshot || icsSnapshot.sessionKey !== icsSessionKey || icsSnapshot.timezone !== calendarTimezone) {
      return visible;
    }

    for (const event of icsSnapshot.events) {
      const source = icsSourcesById.get(event.id);
      if (!source || source.ics_uid !== event.ics_uid || source.created_at !== event.created_at) continue;
      // The SQLite exclusion timestamp is UTC even when the response omits its offset.
      const utcStart = Date.parse(event.ics_occurrence_start_utc ?? "");
      const excluded = source.exclusions.some(({ occurrence_start_at }) => {
        const date = /(?:Z|[+-]\d{2}:\d{2})$/i.test(occurrence_start_at)
          ? occurrence_start_at : `${occurrence_start_at}Z`;
        return Date.parse(date) === utcStart;
      });
      if (!excluded) visible.push(event);
    }
    return visible;
  }, [calendarEvents, icsSourcesById, icsSnapshot, icsSessionKey, calendarTimezone]);

  const todaysEvents = useMemo(() => {
    const today = getLocalDate();
    const hiddenOverviewGroupIds = new Set(
      calendarGroups
        .filter((group) => group.hide_from_dashboard_and_month)
        .map((group) => group.id),
    );
    return getCalendarOccurrences(
      calendarVisibleEvents,
      dateFromLocalValue(today),
      dateAtEndOfDay(today),
      calendarGroups,
    ).filter(
      ({ event }) => !event.group_id || !hiddenOverviewGroupIds.has(event.group_id),
    );
  }, [calendarVisibleEvents, calendarGroups]);

  const openShoppingList = useMemo(
    () => shoppingList.filter((item) => !item.is_checked),
    [shoppingList],
  );

  const todoEvents = useMemo(
    () =>
      calendarEvents
        .filter(
          (event) =>
            event.entry_type === "task" &&
            (event.user_id === null ||
              event.user_id === undefined ||
              event.user_id === userId),
        )
        .sort(
          (first, second) =>
            Number(first.is_completed) - Number(second.is_completed) ||
            new Date(first.created_at).getTime() -
              new Date(second.created_at).getTime() ||
            first.title.localeCompare(second.title, "de-DE"),
        ),
    [calendarEvents, userId],
  );
  const openTodos = useMemo(
    () => todoEvents.filter((event) => !event.is_completed),
    [todoEvents],
  );

  const masterDataFoods = useMemo(() => {
    const preparedFoodIds = new Set<number>();
    // Older databases and recipe-only imports may lack the prepared-food link.
    const recipesWithoutPreparedFood = new Set<string>();
    for (const recipe of recipes) {
      if (recipe.prepared_food_id != null) {
        preparedFoodIds.add(recipe.prepared_food_id);
      } else {
        recipesWithoutPreparedFood.add(recipe.name);
      }
    }

    return foods.filter((food) =>
      !preparedFoodIds.has(food.id) &&
      !(food.brand === "Zubereitet" && food.category === "Gericht" && recipesWithoutPreparedFood.has(food.name)),
    );
  }, [foods, recipes]);
  const recipeMasterDataOpen = activePage === "masterData" && activeMasterDataTab === "recipes";

  const pageTitle =
    activePage === "masterData"
      ? "Stammdaten verwalten"
      : pageNavigation.find((item) => item.id === activePage)?.label ?? "Dashboard";
  const appliedTheme =
    activePage === "settings" && activeUser
      ? userSettingsForm.theme
      : activeUser?.theme ?? "light";

  async function submitInventory(event: FormEvent) {
    event.preventDefault();
    try {
      setApiError(null);
      if (editingInventoryItemId !== null && parseQuantityInput(inventoryForm.quantity) < 0) {
        const item = inventory.find((row) => row.id === editingInventoryItemId);
        if (!item) throw new Error("Die Bestandsposition ist nicht mehr vorhanden.");
        setInventoryRemoval({ item, expectedUpdatedAt: inventoryForm.expected_updated_at });
        return;
      }
      const payload = createInventoryPayload(inventoryForm, productGroups, foods, productUnits);
      if (editingInventoryItemId === null) {
        await createInventoryItem(payload);
      } else {
        await updateInventoryItem(editingInventoryItemId, { ...payload, expected_updated_at: inventoryForm.expected_updated_at });
      }
      setInventoryForm(createInitialInventoryForm());
      setEditingInventoryItemId(null);
      setInventoryCreateOpen(false);
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  function startEditingInventoryItem(item: InventoryItem) {
    setApiError(null);
    setInventoryForm(createInventoryFormFromItem(item));
    setEditingInventoryItemId(item.id);
    setInventoryCreateOpen(false);
    setActivePage("foods");
  }

  function startStoringFood(food: Food) {
    setApiError(null);
    setInventoryForm(
      createInventoryFormFromFood(food, productGroups, productUnits),
    );
    setEditingInventoryItemId(null);
    setInventoryCreateOpen(true);
    setActivePage("foods");
  }

  function startCreatingInventoryItem() {
    setApiError(null);
    setInventoryForm(createInitialInventoryForm());
    setEditingInventoryItemId(null);
    setInventoryCreateOpen(true);
    setActivePage("foods");
  }

  function cancelEditingInventoryItem() {
    setApiError(null);
    setInventoryForm(createInitialInventoryForm());
    setEditingInventoryItemId(null);
    setInventoryCreateOpen(false);
  }

  async function previewReceiptImportFile(
    filename: string,
    contentBase64: string,
  ): Promise<ReceiptImportPreview> {
    try {
      setApiError(null);
      return await previewReceiptImport(filename, contentBase64);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
      throw error;
    }
  }

  async function submitReceiptImport(
    request: ReceiptImportBookRequest,
  ): Promise<ReceiptImportBookResult> {
    try {
      setApiError(null);
      const result = await bookReceiptImport(request);
      await loadData();
      return result;
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
      throw error;
    }
  }

  async function decreaseInventory(item: InventoryItem) {
    if (inventoryDecreaseInFlight.current || inventoryRemoval) return;
    inventoryDecreaseInFlight.current = true;
    setInventoryDecreaseBusy(true);
    try {
      setApiError(null);
      await decreaseInventoryItem(item.id, 1);
      await loadData();
    } catch (error) {
      if (error instanceof ApiResponseError && error.status === 422 && error.message === "Quantity cannot fall below 0") {
        setInventoryRemoval({ item, expectedUpdatedAt: item.updated_at });
      } else {
        setApiError(apiErrorMessage(error));
      }
    } finally {
      inventoryDecreaseInFlight.current = false;
      setInventoryDecreaseBusy(false);
    }
  }

  async function removeInventoryItem(id: number, expectedUpdatedAt?: string) {
    try {
      setApiError(null);
      await deleteInventoryItem(id, expectedUpdatedAt);
      if (editingInventoryItemId === id) {
        cancelEditingInventoryItem();
      }
      await loadData();
      return true;
    } catch (error) {
      if (expectedUpdatedAt && error instanceof ApiResponseError && (error.status === 404 || error.status === 409)) {
        setInventoryRemoval(null);
        await loadData();
      }
      setApiError(apiErrorMessage(error));
      return false;
    }
  }

  async function submitProductGroup(event: FormEvent) {
    event.preventDefault();
    try {
      setApiError(null);
      await createProductGroup(createProductGroupPayload(productGroupForm));
      setProductGroupForm(initialProductGroupForm);
      await loadData();
      return true;
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
      return false;
    }
  }

  async function submitProductUnit(event: FormEvent) {
    event.preventDefault();
    try {
      setApiError(null);
      await createProductUnit(createProductUnitPayload(productUnitForm));
      setProductUnitForm(initialProductUnitForm);
      await loadData();
      return true;
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Mengeneinheit konnte nicht gespeichert werden.");
      return false;
    }
  }

  async function submitFood(event: FormEvent) {
    event.preventDefault();
    try {
      setApiError(null);
      const payload = createFoodPayload(foodForm, productUnits);
      if (editingFoodId === null) {
        await createFood(payload);
      } else {
        await updateFood(editingFoodId, payload);
      }
      setFoodForm(createInitialFoodForm());
      setEditingFoodId(null);
      await loadData();
      return true;
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
      return false;
    }
  }

  function startEditingFood(food: Food) {
    setApiError(null);
    setFoodForm(createFoodFormFromFood(food));
    setEditingFoodId(food.id);
  }

  async function createFoodFromBarcode(barcode: string): Promise<Food> {
    const result = await lookupFoodByBarcode(barcode);
    await loadData();
    // Keep the imported product visible even when the list endpoint is paginated.
    setFoods((current) => [result.food, ...current.filter((food) => food.id !== result.food.id)]);
    return result.food;
  }

  function cancelEditingFood() {
    setApiError(null);
    setFoodForm(createInitialFoodForm());
    setEditingFoodId(null);
  }

  async function removeFood(foodId: number) {
    try {
      setApiError(null);
      await deleteFood(foodId);
      if (editingFoodId === foodId) {
        cancelEditingFood();
      }
      await loadData();
    } catch (error) {
      if (!isReferencedDeleteError(error)) {
        setApiError(apiErrorMessage(error));
        return;
      }

      const keepReference = window.confirm(
        "Dieses Lebensmittel wird noch verwendet, zum Beispiel im Kalorientracker. Aus normalen Listen ausblenden und Referenzen behalten?",
      );
      if (!keepReference) {
        return;
      }

      try {
        await deleteFood(foodId, true);
        if (editingFoodId === foodId) {
          cancelEditingFood();
        }
        await loadData();
      } catch (archiveError) {
        setApiError(apiErrorMessage(archiveError));
      }
    }
  }

  async function submitStorageLocation(event: FormEvent) {
    event.preventDefault();
    try {
      setApiError(null);
      const payload = {
        name: storageLocationForm.name,
      } satisfies StorageLocationCreate;
      if (editingStorageLocationId === null) {
        await createStorageLocation(payload);
      } else {
        await updateStorageLocation(
          editingStorageLocationId,
          payload satisfies StorageLocationUpdate,
        );
      }
      setStorageLocationForm(initialStorageLocationForm);
      setEditingStorageLocationId(null);
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  function startEditingStorageLocation(location: StorageLocation) {
    setStorageLocationForm({ name: location.name });
    setEditingStorageLocationId(location.id);
  }

  function cancelEditingStorageLocation() {
    setStorageLocationForm(initialStorageLocationForm);
    setEditingStorageLocationId(null);
  }

  async function removeStorageLocation(locationId: number) {
    try {
      setApiError(null);
      await deleteStorageLocation(locationId);
      if (editingStorageLocationId === locationId) {
        cancelEditingStorageLocation();
      }
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  async function submitMasterProductGroup(event: FormEvent) {
    event.preventDefault();
    try {
      setApiError(null);
      const payload = createProductGroupPayload(masterProductGroupForm);
      if (editingProductGroupId === null) {
        await createProductGroup(payload);
      } else {
        await updateProductGroup(editingProductGroupId, payload);
      }
      setMasterProductGroupForm(initialProductGroupForm);
      setEditingProductGroupId(null);
      await loadData();
      return true;
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
      return false;
    }
  }

  function startEditingProductGroup(group: ProductGroup) {
    setMasterProductGroupForm({
      name: group.name,
      priority: String(group.priority ?? 0),
      default_expiry_days: toFormValue(group.default_expiry_days),
      default_storage_location: group.default_storage_location ?? "",
    });
    setEditingProductGroupId(group.id);
  }

  function cancelEditingProductGroup() {
    setMasterProductGroupForm(initialProductGroupForm);
    setEditingProductGroupId(null);
  }

  async function removeProductGroup(groupId: number) {
    try {
      setApiError(null);
      await deleteProductGroup(groupId);
      if (editingProductGroupId === groupId) {
        cancelEditingProductGroup();
      }
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  async function submitMasterProductUnit(event: FormEvent) {
    event.preventDefault();
    try {
      setApiError(null);
      const payload = createProductUnitPayload(masterProductUnitForm);
      if (editingProductUnitId === null) {
        await createProductUnit(payload);
      } else {
        await updateProductUnit(
          editingProductUnitId,
          payload satisfies ProductUnitUpdate,
        );
      }
      setMasterProductUnitForm(initialProductUnitForm);
      setEditingProductUnitId(null);
      await loadData();
      return true;
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
      return false;
    }
  }

  function startEditingProductUnit(unit: ProductUnit) {
    setApiError(null);
    setMasterProductUnitForm({
      name: unit.name,
      default_conversion_quantity: toFormValue(unit.default_conversion_quantity),
      default_conversion_unit: unit.default_conversion_unit ?? "",
    });
    setEditingProductUnitId(unit.id);
  }

  function cancelEditingProductUnit() {
    setApiError(null);
    setMasterProductUnitForm(initialProductUnitForm);
    setEditingProductUnitId(null);
  }

  async function removeProductUnit(unitId: number) {
    try {
      setApiError(null);
      await deleteProductUnit(unitId);
      if (editingProductUnitId === unitId) {
        cancelEditingProductUnit();
      }
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  async function toggleRecipeNutrition(recipeId: number) {
    if (recipeNutrition[recipeId]) {
      setRecipeNutrition((current) => {
        const next = { ...current };
        delete next[recipeId];
        return next;
      });
      return;
    }

    try {
      setApiError(null);
      const values = await getRecipeNutrition(recipeId);
      setRecipeNutrition((current) => ({
        ...current,
        [recipeId]: values,
      }));
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  async function syncRecipeIngredients(recipeId: number, mode: RecipeShoppingListMode) {
    try {
      setApiError(null);
      const result = await syncRecipeShoppingList(recipeId, mode);
      await loadData();
      return result;
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
      throw error;
    }
  }

  async function prepareRecipeFromInventory(
    recipeId: number,
    prepareSubrecipes: boolean,
  ): Promise<RecipePrepareResult> {
    try {
      setApiError(null);
      const result = await prepareRecipe(recipeId, prepareSubrecipes);
      await loadData();
      return result;
    } catch (error) {
      throw error;
    }
  }

  async function submitRecipe(event: FormEvent) {
    event.preventDefault();
    try {
      setApiError(null);
      const payload = createRecipePayload(recipeForm);
      if (editingRecipeId === null) {
        await createRecipe({
          ...payload,
          created_by_user_id: userId,
          ingredients: pendingRecipeIngredients.map((ingredient) => ({
            food_id: ingredient.food_id,
            quantity: ingredient.quantity,
            unit: ingredient.unit,
            notes: ingredient.notes,
          })),
        });
      } else {
        await updateRecipe(editingRecipeId, payload);
        setRecipeNutrition((current) => {
          if (!(editingRecipeId in current)) return current;
          const next = { ...current };
          delete next[editingRecipeId];
          return next;
        });
      }
      await loadData();
      closeRecipeEditor();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  function startCreatingRecipe() {
    setRecipeForm(initialRecipeForm);
    setEditingRecipeId(null);
    setPendingRecipeIngredients([]);
    setRecipeIngredientForms((current) => {
      const next = { ...current };
      delete next[draftRecipeIngredientKey];
      return next;
    });
    setRecipeStepDraft("");
    setRecipeEditorOpen(true);
  }

  function startEditingRecipe(recipe: Recipe) {
    setRecipeForm(createRecipeFormFromRecipe(recipe));
    setEditingRecipeId(recipe.id);
    setPendingRecipeIngredients([]);
    setRecipeIngredientForms((current) => {
      const next = { ...current };
      delete next[draftRecipeIngredientKey];
      delete next[recipe.id];
      return next;
    });
    setRecipeStepDraft("");
    setRecipeEditorOpen(true);
  }

  async function duplicateRecipeAndEdit(recipeId: number) {
    if (recipeActionInFlight.current) return;
    recipeActionInFlight.current = true;
    setRecipeActionRunning(true);
    setRecipeTransferMessage("");
    try {
      setApiError(null);
      const copy = await duplicateRecipe(recipeId);
      setRecipes(current => [...current, copy]);
      startEditingRecipe(copy);
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Rezept konnte nicht dupliziert werden.");
    } finally {
      recipeActionInFlight.current = false;
      setRecipeActionRunning(false);
    }
  }

  function closeRecipeEditor() {
    const recipeId = editingRecipeId;
    setRecipeForm(initialRecipeForm);
    setEditingRecipeId(null);
    setPendingRecipeIngredients([]);
    setRecipeIngredientForms((current) => {
      const next = { ...current };
      delete next[draftRecipeIngredientKey];
      if (recipeId !== null) {
        delete next[recipeId];
      }
      return next;
    });
    setRecipeStepDraft("");
    setRecipeEditorOpen(false);
  }

  function addRecipeStep() {
    const nextStep = recipeStepDraft.trim();
    if (!nextStep) {
      return;
    }
    const steps = splitRecipeSteps(recipeForm.instructions);
    setRecipeForm({
      ...recipeForm,
      instructions: joinRecipeSteps([...steps, nextStep]),
    });
    setRecipeStepDraft("");
  }

  function removeRecipeStep(index: number) {
    const steps = splitRecipeSteps(recipeForm.instructions).filter(
      (_, stepIndex) => stepIndex !== index,
    );
    setRecipeForm({
      ...recipeForm,
      instructions: joinRecipeSteps(steps),
    });
  }

  function updateRecipeIngredientForm(
    recipeId: number,
    form: RecipeIngredientForm,
  ) {
    setRecipeIngredientForms((current) => ({
      ...current,
      [recipeId]: form,
    }));
  }

  async function submitRecipeIngredient(recipeId: number, event: FormEvent) {
    event.preventDefault();
    const form = recipeIngredientForms[recipeId] ?? initialRecipeIngredientForm;
    const selectedFood = findFoodByIngredientForm(foods, form);
    if (!selectedFood) {
      setApiError(
        "Bitte ein Lebensmittel ueber die Suche auswaehlen oder exakt eintragen.",
      );
      return;
    }
    if (!foodInventoryUnitNames(selectedFood, productUnits).includes(form.unit)) {
      setApiError("Bitte eine hinterlegte Mengeneinheit des Lebensmittels auswählen.");
      return;
    }

    const ingredientPayload = {
      food_id: selectedFood.id,
      quantity: toQuantityNumber(form.quantity, 1),
      unit: form.unit,
      notes: optionalText(form.notes),
    };

    if (recipeId === draftRecipeIngredientKey) {
      setApiError(null);
      setPendingRecipeIngredients((current) => [
        ...current,
        {
          temp_id: createDraftId(),
          food: selectedFood,
          ...ingredientPayload,
        },
      ]);
      setRecipeIngredientForms((current) => {
        const next = { ...current };
        delete next[recipeId];
        return next;
      });
      return;
    }

    try {
      setApiError(null);
      await createRecipeIngredient(recipeId, ingredientPayload);
      setRecipeIngredientForms((current) => {
        const next = { ...current };
        delete next[recipeId];
        return next;
      });
      setRecipeNutrition((current) => {
        const next = { ...current };
        delete next[recipeId];
        return next;
      });
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  function updatePendingRecipeIngredientAmount(tempId: string, quantity: string) {
    setPendingRecipeIngredients((current) =>
      current.map((ingredient) =>
        ingredient.temp_id === tempId
          ? { ...ingredient, quantity: toQuantityNumber(quantity, ingredient.quantity) }
          : ingredient,
      ),
    );
  }

  function removePendingRecipeIngredient(tempId: string) {
    setPendingRecipeIngredients((current) =>
      current.filter((ingredient) => ingredient.temp_id !== tempId),
    );
  }

  async function updateRecipeIngredientAmount(
    ingredient: RecipeIngredient,
    quantity: string,
  ) {
    try {
      setApiError(null);
      await updateRecipeIngredient(ingredient.id, {
        food_id: ingredient.food_id,
        quantity: toQuantityNumber(quantity, ingredient.quantity),
        unit: ingredient.unit,
        notes: ingredient.notes,
      });
      setRecipeNutrition((current) => {
        const next = { ...current };
        delete next[ingredient.recipe_id];
        return next;
      });
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  async function removeRecipe(recipeId: number) {
    try {
      setApiError(null);
      await deleteRecipe(recipeId);
      if (editingRecipeId === recipeId) {
        closeRecipeEditor();
      }
      setRecipeIngredientForms((current) => {
        const next = { ...current };
        delete next[recipeId];
        return next;
      });
      setRecipeNutrition((current) => {
        const next = { ...current };
        delete next[recipeId];
        return next;
      });
      await loadData();
    } catch (error) {
      if (!isReferencedDeleteError(error)) {
        setApiError(apiErrorMessage(error));
        return;
      }

      const keepReference = window.confirm(
        "Dieses Gericht wird noch verwendet, zum Beispiel im Kalorientracker. Aus normalen Listen ausblenden und Referenzen behalten?",
      );
      if (!keepReference) {
        return;
      }

      try {
        await deleteRecipe(recipeId, true);
        if (editingRecipeId === recipeId) {
          closeRecipeEditor();
        }
        setRecipeIngredientForms((current) => {
          const next = { ...current };
          delete next[recipeId];
          return next;
        });
        setRecipeNutrition((current) => {
          const next = { ...current };
          delete next[recipeId];
          return next;
        });
        await loadData();
      } catch (archiveError) {
        setApiError(apiErrorMessage(archiveError));
      }
    }
  }

  async function removeRecipeIngredient(recipeId: number, ingredientId: number) {
    try {
      setApiError(null);
      await deleteRecipeIngredient(ingredientId);
      setRecipeNutrition((current) => {
        const next = { ...current };
        delete next[recipeId];
        return next;
      });
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  async function submitMeal(event?: FormEvent, booking?: { deductInventory: boolean; bookingKey: string }) {
    event?.preventDefault();
    try {
      setApiError(null);
      const date = mealForm.date || selectedDate;
      const originalMealLog = mealLogs.find((mealLog) => mealLog.id === editingMealLogId);
      const originalForm = originalMealLog && createMealFormFromLog(originalMealLog);
      const dateOnlyChange = originalForm && date !== originalForm.date &&
        Object.entries(originalForm).every(([field, value]) => field === "date" || mealForm[field as keyof MealForm] === value);
      const seconds = dateOnlyChange && originalMealLog
        ? String(new Date(originalMealLog.eaten_at).getSeconds()).padStart(2, "0")
        : "00";
      const basePayload = {
        eaten_at: `${date}T${mealForm.time}:${seconds}`,
        meal_type: optionalText(mealForm.meal_type),
        notes: optionalText(mealForm.notes),
        user_id: userId,
      };
      let payload;

      if (mealForm.kind === "quick") {
        const quickName = optionalText(mealForm.quick_name);
        const quickProtein = optionalNumber(mealForm.quick_protein) ?? 0;
        const quickFat = optionalNumber(mealForm.quick_fat) ?? 0;
        const quickCarbs = optionalNumber(mealForm.quick_carbs) ?? 0;
        const estimatedCalories = quickProtein * 4 + quickFat * 9 + quickCarbs * 4;
        const quickCalories = optionalNumber(mealForm.quick_calories) ?? estimatedCalories;

        if (quickName === null) {
          setApiError("Bitte einen Namen fuer den Quick-Add eintragen.");
          return false;
        }
        if (
          quickCalories === 0 &&
          quickProtein === 0 &&
          quickFat === 0 &&
          quickCarbs === 0
        ) {
          setApiError("Bitte mindestens einen Naehrwert fuer den Quick-Add eintragen.");
          return false;
        }

        payload = {
          ...basePayload,
          quantity: 1,
          unit: "quick",
          food_id: null,
          recipe_id: null,
          quick_add_name: quickName,
          quick_calories: quickCalories,
          quick_protein: quickProtein,
          quick_fat: quickFat,
          quick_carbs: quickCarbs,
        };
      } else {
        const targetId = Number(mealForm.target_id);
        if (!Number.isFinite(targetId) || targetId <= 0) {
          setApiError("Bitte ein Lebensmittel oder Gericht auswaehlen.");
          return false;
        }

        payload = {
          ...basePayload,
          quantity: toQuantityNumber(mealForm.quantity, 1),
          unit: mealForm.unit,
          food_id: mealForm.kind === "food" ? targetId : null,
          recipe_id: mealForm.kind === "recipe" ? targetId : null,
          quick_add_name: null,
          quick_calories: null,
          quick_protein: null,
          quick_fat: null,
          quick_carbs: null,
        };
      }
      if (editingMealLogId === null) {
        await createMealLog({
          ...payload,
          deduct_inventory: booking?.deductInventory ?? false,
          booking_key: booking?.bookingKey,
        });
      } else {
        await updateMealLog(editingMealLogId, dateOnlyChange ? { eaten_at: basePayload.eaten_at } : payload);
      }
      if (date === selectedDate) {
        await loadData();
      } else {
        setSelectedDate(date);
      }
      setMealForm(initialMealForm);
      setEditingMealLogId(null);
      return true;
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
      return false;
    }
  }

  function startEditingMealLog(mealLog: MealLog) {
    setSelectedDate(getMealLogDate(mealLog));
    setMealForm(createMealFormFromLog(mealLog));
    setEditingMealLogId(mealLog.id);
  }

  function cancelEditingMealLog() {
    setMealForm(initialMealForm);
    setEditingMealLogId(null);
  }

  async function removeMealLog(mealLogId: number) {
    try {
      setApiError(null);
      await deleteMealLog(mealLogId);
      if (editingMealLogId === mealLogId) {
        cancelEditingMealLog();
      }
      await loadData();
      return true;
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
      return false;
    }
  }

  async function transferMealLog(mealLog: MealLog, date: string, time: string, mode: MealLogTransferMode) {
    try {
      setApiError(null);
      const seconds = time === getMealLogTime(mealLog)
        ? String(new Date(mealLog.eaten_at).getSeconds()).padStart(2, "0")
        : "00";
      const eatenAt = `${date}T${time}:${seconds}`;
      if (mode === "copy") {
        await createMealLog({
          eaten_at: eatenAt,
          user_id: mealLog.user_id ?? userId,
          food_id: mealLog.food_id,
          recipe_id: mealLog.recipe_id,
          quantity: mealLog.quantity,
          unit: mealLog.unit,
          meal_type: mealLog.meal_type,
          notes: mealLog.notes,
          meal_source: mealLog.meal_source,
          planned_inventory_deduction: mealLog.planned_inventory_deduction,
          quick_add_name: mealLog.quick_add_name,
          quick_calories: mealLog.quick_calories,
          quick_protein: mealLog.quick_protein,
          quick_fat: mealLog.quick_fat,
          quick_carbs: mealLog.quick_carbs,
        });
      } else {
        await updateMealLog(mealLog.id, { eaten_at: eatenAt });
        if (editingMealLogId === mealLog.id) {
          setMealForm((current) => ({ ...current, date, time }));
        }
      }
      if (date === selectedDate) await loadData();
      else setSelectedDate(date);
      return true;
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
      return false;
    }
  }

  async function submitWeightEntry(event: FormEvent) {
    event.preventDefault();
    const weight = toQuantityNumber(weightForm.weight_kg, 0);
    if (!Number.isFinite(weight) || weight <= 0) {
      setApiError("Bitte ein gueltiges Gewicht eintragen.");
      return;
    }

    try {
      setApiError(null);
      const payload = {
        measured_at: `${weightForm.date}T00:00:00`,
        weight_kg: weight,
        notes: optionalText(weightForm.notes),
        user_id: userId,
      } satisfies WeightEntryCreate;
      if (editingWeightEntryId === null) {
        await createWeightEntry(payload);
      } else {
        await updateWeightEntry(editingWeightEntryId, payload);
      }
      setWeightForm(createInitialWeightForm());
      setEditingWeightEntryId(null);
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  function startEditingWeightEntry(entry: WeightEntry) {
    const measuredAt = new Date(entry.measured_at);
    setWeightForm({
      date: getLocalDate(measuredAt),
      weight_kg: toFormValue(entry.weight_kg),
      notes: entry.notes ?? "",
    });
    setEditingWeightEntryId(entry.id);
  }

  function cancelEditingWeightEntry() {
    setWeightForm(createInitialWeightForm());
    setEditingWeightEntryId(null);
  }

  async function removeWeightEntry(entryId: number) {
    await runAction(async () => {
      await deleteWeightEntry(entryId);
      if (editingWeightEntryId === entryId) {
        cancelEditingWeightEntry();
      }
    });
  }

  async function updateMealPrepSlot(
    date: string,
    slotId: MealPrepSlotKey,
    value: string,
  ) {
    try {
      setApiError(null);
      const slot = mealPrepSlots.find((item) => item.id === slotId);
      if (!slot) {
        return;
      }
      const existingMealLog =
        mealLogs.find((mealLog) =>
          isMealPrepSlotLog(mealLog, date, slot, userId),
        ) ?? null;

      if (!value) {
        if (existingMealLog) {
          await deleteMealLog(existingMealLog.id);
          if (editingMealLogId === existingMealLog.id) {
            cancelEditingMealLog();
          }
          await loadData();
        }
        return;
      }

      const selection = parseMealPrepSelectionValue(value);
      if (!selection) {
        setApiError("Bitte ein Lebensmittel oder Gericht auswaehlen.");
        return;
      }

      const basePayload = {
        eaten_at: `${date}T${slot.time}:00`,
        meal_type: slot.label,
        notes: "Mealprep: Bestand am Tag buchen",
        user_id: userId,
        meal_source: mealPrepSource,
        planned_inventory_deduction: true,
      };

      if (selection.kind === "food") {
        const food = foods.find((item) => item.id === selection.id);
        if (!food) {
          setApiError("Lebensmittel wurde nicht gefunden.");
          return;
        }
        const unit = productUnitNameForFood(food, productUnits) || "g";
        const payload = {
          ...basePayload,
          quantity: normalizedUnitName(unit) === "g" ? 100 : 1,
          unit,
          food_id: food.id,
          recipe_id: null,
          quick_add_name: null,
          quick_calories: null,
          quick_protein: null,
          quick_fat: null,
          quick_carbs: null,
        };
        if (existingMealLog) {
          await updateMealLog(existingMealLog.id, payload);
        } else {
          await createMealLog(payload);
        }
      } else {
        const recipe = recipes.find((item) => item.id === selection.id);
        if (!recipe) {
          setApiError("Gericht wurde nicht gefunden.");
          return;
        }
        const payload = {
          ...basePayload,
          quantity: 1,
          unit: "serving",
          food_id: null,
          recipe_id: recipe.id,
          quick_add_name: null,
          quick_calories: null,
          quick_protein: null,
          quick_fat: null,
          quick_carbs: null,
        };
        if (existingMealLog) {
          await updateMealLog(existingMealLog.id, payload);
        } else {
          await createMealLog(payload);
        }
      }

      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  async function schedulePreparedRecipeServings(
    result: RecipePrepareResult,
    startDate: string,
    slots: MealPrepSelection[],
  ) {
    setApiError(null);
    try {
      const planned = await planPreparedMeals({
        recipe_id: result.recipe_id,
        inventory_item_id: result.inventory_item.id,
        user_id: userId,
        start_date: startDate,
        slots,
      });
      await loadData();
      return planned.length;
    } catch (error) {
      if (error instanceof ApiResponseError && error.status === 409) await loadData();
      throw error;
    }
  }

  async function submitShoppingItem(event: FormEvent) {
    event.preventDefault();
    try {
      setApiError(null);

      if (shoppingForm.source === "food") {
        const foodId = optionalInteger(shoppingForm.food_id);
        const food = foods.find((item) => item.id === foodId);
        if (!food) {
          setApiError("Bitte ein Lebensmittel auswaehlen.");
          return;
        }

        const unit = productUnitNameForFood(food, productUnits);
        await createShoppingListItem({
          name: food.name,
          food_id: food.id,
          quantity: toQuantityNumber(shoppingForm.quantity, 1),
          unit: unit || "pcs",
          is_checked: false,
          notes: optionalText(shoppingForm.notes),
        });
      } else {
        const name = optionalText(shoppingForm.name);
        if (!name) {
          setApiError("Bitte einen Namen fuer den Einkaufsartikel eingeben.");
          return;
        }

        await createShoppingListItem({
          name,
          quantity: toQuantityNumber(shoppingForm.quantity, 1),
          unit: shoppingForm.unit || "pcs",
          is_checked: false,
          notes: optionalText(shoppingForm.notes),
        });
      }

      setShoppingForm(initialShoppingForm);
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  function increaseShoppingItemQuantity(item: ShoppingListItem) {
    return runAction(() =>
      updateShoppingListItem(item.id, {
        name: item.name,
        food_id: item.food_id ?? null,
        inventory_item_id: item.inventory_item_id ?? null,
        quantity: normalizeFractionalQuantityValue(item.quantity + 1),
        unit: item.unit,
        store: item.store ?? null,
        is_checked: item.is_checked,
        notes: item.notes ?? null,
      }),
    );
  }

  async function importShoppingItemsToInventory(
    unknownItemAction: ShoppingListInventoryUnknownAction = "ask",
  ) {
    try {
      setApiError(null);
      const result = await importShoppingListToInventory({
        unknown_item_action: unknownItemAction,
      });
      if (!result.requires_decision) {
        await loadData();
      }
      return result;
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
      throw error;
    }
  }

  async function submitCalendarEntry(event: FormEvent) {
    event.preventDefault();
    try {
      setApiError(null);
      const trainingPlanIds = calendarForm.training_plan_ids.filter(Boolean).map(Number);
      if (calendarForm.recurrence_frequency === "cycle" && trainingPlanIds.length === 0) {
        throw new Error("Bitte mindestens einen Trainingsplan wählen.");
      }
      if (calendarForm.recurrence_frequency === "none" && trainingPlanIds.length > 1) {
        throw new Error("Bitte eine Wiederholung wählen, wenn der Termin mehrere Trainingspläne hat.");
      }
      const startDate = calendarForm.date;
      const endDate =
        calendarForm.end_date && calendarForm.end_date >= startDate
          ? calendarForm.end_date
          : startDate;
      const startAt = calendarForm.all_day
        ? `${startDate}T00:00:00`
        : `${startDate}T${calendarForm.start_time}:00`;
      const endAt = calendarForm.all_day
        ? `${endDate}T23:59:00`
        : calendarForm.end_time
          ? `${endDate}T${calendarForm.end_time}:00`
          : null;
      const payload = {
        title: calendarForm.title,
        description: optionalText(calendarForm.description),
        start_at: startAt,
        end_at: endAt,
        location: optionalText(calendarForm.location),
        entry_type: calendarForm.entry_type,
        all_day: calendarForm.all_day,
        is_completed: false,
        ...recurrencePayload(calendarForm),
        user_id: userId,
        group_id: optionalNumber(calendarForm.group_id),
        training_plan_ids: trainingPlanIds,
      } satisfies CalendarEventCreate;
      const calendarEvent =
        editingCalendarEventId === null
          ? await createCalendarEvent(payload)
          : await updateCalendarEvent(editingCalendarEventId, payload);
      await loadData();
      setCalendarDate(getLocalDate(new Date(calendarEvent.start_at)));
      return true;
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
      return false;
    }
  }

  function selectCalendarDate(value: string) {
    setCalendarDate(value);
    if (editingCalendarEventId === null) {
      setCalendarForm((current) => withCalendarDate(current, value));
    }
  }

  function openDashboardOccurrence(occurrence: CalendarOccurrence) {
    if (occurrence.trainingPlanId) {
      startScheduledTraining(occurrence);
      return;
    }

    setCalendarDate(occurrence.date);
    setCalendarForm(createCalendarForm(occurrence.date));
    setEditingCalendarEventId(null);
    cancelEditingCalendarGroup();
    navigateToPage("calendar", occurrence.key);
  }

  function startEditingCalendarEntry(event: CalendarEvent) {
    setCalendarForm(createCalendarFormFromEvent(event));
    setEditingCalendarEventId(event.id);
    navigateToPage("calendar");
  }

  function cancelEditingCalendarEntry() {
    setCalendarForm(createCalendarForm(calendarDate));
    setEditingCalendarEventId(null);
  }

  function removeCalendarOccurrence(occurrence: CalendarOccurrence) {
    const remove = () => isCalendarSeries(occurrence.event)
      ? excludeCalendarOccurrence(
        occurrence.event.id,
        occurrence.event.ics_occurrence_start_utc ?? `${getLocalDate(occurrence.occurrenceStartAt)}T${formatTimeInput(
          occurrence.occurrenceStartAt,
        )}:00`,
      )
      : deleteCalendarEvent(occurrence.event.id);
    return occurrence.trainingPlanId ? changeTrainingSchedule(remove) : runAction(remove);
  }

  async function changeTrainingSchedule(action: () => Promise<unknown>) {
    if (trainingScheduleBusyRef.current) return;
    trainingScheduleBusyRef.current = true;
    setTrainingScheduleBusy(true);
    try {
      await runAction(action);
    } finally {
      trainingScheduleBusyRef.current = false;
      setTrainingScheduleBusy(false);
    }
  }

  function shiftTrainingOccurrence(occurrence: CalendarOccurrence, direction: TrainingShiftDirection) {
    const shift = direction === "advance" ? advanceCalendarOccurrence : skipCalendarOccurrence;
    return changeTrainingSchedule(() => shift(
      occurrence.event.id,
      `${getLocalDate(occurrence.occurrenceStartAt)}T${formatTimeInput(occurrence.occurrenceStartAt)}:00`,
    ));
  }

  function undoTrainingShift(eventId: number, shiftId: number) {
    return changeTrainingSchedule(() => undoCalendarShift(eventId, shiftId));
  }

  function scheduleTrainingPlan(plan?: TrainingPlan) {
    setEditingCalendarEventId(null);
    setCalendarDate(getLocalDate());
    setCalendarForm({
      ...createCalendarForm(),
      title: plan?.name ?? "Training",
      training_plan_ids: plan ? [String(plan.id)] : [],
      recurrence_frequency: "cycle",
      start_time: "18:00",
      end_time: "19:00",
    });
    navigateToPage("calendar");
  }

  function startScheduledTraining(occurrence: CalendarOccurrence) {
    navigateToPage("training");
    if (isTrainingOccurrenceCompleted(occurrence, trainingSessions)) return;

    const plan = trainingPlans.find((item) => item.id === occurrence.trainingPlanId);
    if (!plan) {
      setApiError("Der verknüpfte Trainingsplan ist für dieses Profil nicht verfügbar.");
      return;
    }
    const start = occurrence.occurrenceStartAt;
    const occurrenceStartAt = `${getLocalDate(start)}T${formatTimeInput(start)}:00`;
    setTrainingSessionForm((form) => {
      if (form.calendar_event_id === occurrence.event.id && form.calendar_occurrence_start_at === occurrenceStartAt) {
        return form;
      }
      return {
        ...createTrainingSessionFormForPlan(plan),
        date: occurrence.date,
        calendar_event_id: occurrence.event.id,
        calendar_occurrence_start_at: occurrenceStartAt,
      };
    });
    setScrollToTrainingEditor(true);
  }

  function removeCalendarSeries(event: CalendarEvent, scope: CalendarDeletionScope) {
    if (scope === "all") return runAction(() => deleteCalendarEvent(event.id));

    const now = new Date();
    const seconds = String(now.getSeconds()).padStart(2, "0");
    const milliseconds = String(now.getMilliseconds()).padStart(3, "0");
    const cutoff = event.is_ics ? now.toISOString()
      : `${getLocalDate(now)}T${formatTimeInput(now)}:${seconds}.${milliseconds}`;
    return runAction(() => truncateCalendarSeries(event.id, cutoff));
  }

  async function submitTodo(event: FormEvent) {
    event.preventDefault();
    const note = todoForm.notes.trim();
    if (!note) {
      setApiError("Bitte eine ToDo-Notiz eintragen.");
      return;
    }

    try {
      setApiError(null);
      const existingTodo =
        editingTodoId === null
          ? null
          : calendarEvents.find((item) => item.id === editingTodoId) ?? null;
      const title = note.length > 80 ? `${note.slice(0, 77)}...` : note;
      const payload = {
        title,
        description: note,
        start_at: existingTodo?.start_at ?? `${getLocalDate()}T00:00:00`,
        end_at: null,
        location: null,
        entry_type: "task",
        all_day: true,
        is_completed: existingTodo?.is_completed ?? false,
        recurrence_frequency: "none",
        recurrence_interval: 1,
        recurrence_until: null,
        user_id: userId,
        group_id: null,
      } satisfies CalendarEventCreate;

      if (editingTodoId === null) {
        await createCalendarEvent(payload);
      } else {
        await updateCalendarEvent(editingTodoId, payload);
      }

      setTodoForm(initialTodoForm);
      setEditingTodoId(null);
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  function startEditingTodo(todo: CalendarEvent) {
    setTodoForm({
      notes: todo.description ?? todo.title,
    });
    setEditingTodoId(todo.id);
    setActivePage("todos");
  }

  function cancelEditingTodo() {
    setTodoForm(initialTodoForm);
    setEditingTodoId(null);
  }

  async function toggleTodo(todo: CalendarEvent) {
    await runAction(() =>
      updateCalendarEvent(todo.id, {
        is_completed: !todo.is_completed,
      }),
    );
  }

  function toggleShoppingItem(item: ShoppingListItem) {
    return runAction(() => item.is_checked ? uncheckShoppingListItem(item.id) : checkShoppingListItem(item.id));
  }

  async function removeTodo(todoId: number) {
    await runAction(async () => {
      await deleteCalendarEvent(todoId);
      if (editingTodoId === todoId) {
        cancelEditingTodo();
      }
    });
  }

  async function submitTrainingPlan(event: FormEvent) {
    event.preventDefault();
    const name = trainingPlanForm.name.trim();
    if (!name) {
      setApiError("Bitte einen Namen fuer den Trainingsplan eintragen.");
      return;
    }

    try {
      setApiError(null);
      const payload = {
        name,
        notes: null,
        user_id: userId,
      };
      if (editingTrainingPlanId === null) {
        await createTrainingPlan({ ...payload, exercises: [] });
      } else {
        await updateTrainingPlan(editingTrainingPlanId, payload);
      }
      setTrainingPlanForm(initialTrainingPlanForm);
      setEditingTrainingPlanId(null);
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  function startEditingTrainingPlan(plan: TrainingPlan) {
    setTrainingPlanForm({
      name: plan.name,
    });
    setEditingTrainingPlanId(plan.id);
    const planId = String(plan.id);
    setTrainingExerciseForm((form) =>
      form.plan_id === planId ? form : { ...initialTrainingExerciseForm, plan_id: planId },
    );
  }

  function cancelEditingTrainingPlan() {
    setTrainingPlanForm(initialTrainingPlanForm);
    setEditingTrainingPlanId(null);
  }

  async function removeTrainingPlan(planId: number) {
    if (!window.confirm("Trainingsplan und seine gespeicherten Einheiten löschen?")) {
      return;
    }
    await runAction(async () => {
      await deleteTrainingPlan(planId);
      if (editingTrainingPlanId === planId) {
        cancelEditingTrainingPlan();
      }
      setTrainingSessionForm(initialTrainingSessionForm);
    });
  }

  async function submitTrainingExercise(event: FormEvent) {
    event.preventDefault();
    const planId = Number(trainingExerciseForm.plan_id);
    const definitionId = Number(trainingExerciseForm.exercise_definition_id);
    const defaultSetCount = Number(trainingExerciseForm.default_set_count);
    const plan = trainingPlans.find((item) => item.id === planId);
    if (!plan || !trainingExerciseDefinitions.some((exercise) => exercise.id === definitionId)) {
      setApiError("Bitte einen Trainingsplan und eine Übung auswählen.");
      return;
    }
    if (!validTrainingSetCount(defaultSetCount)) {
      setApiError(`Bitte eine ganze Anzahl von 1 bis ${maxTrainingSetCount} Standardsätzen eingeben.`);
      return;
    }

    try {
      setApiError(null);
      const position = plan.exercises.reduce((last, exercise) => Math.max(last, exercise.position), -1) + 1;
      const exercise = await createTrainingExercise(planId, {
        exercise_definition_id: definitionId,
        default_set_count: defaultSetCount,
        notes: optionalText(trainingExerciseForm.notes),
        position,
      });
      setTrainingExerciseForm({
        ...initialTrainingExerciseForm,
        plan_id: String(planId),
      });
      setTrainingSessionForm((form) =>
        form.plan_id === String(planId)
          ? {
              ...form,
              sets: [...form.sets, ...createPlannedTrainingSets(exercise)],
            }
          : form,
      );
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  async function saveTrainingExerciseSetCount(exercise: TrainingExercise, count: number) {
    return runAction(async () => {
      const updated = await updateTrainingExercise(exercise.id, { default_set_count: count });
      setTrainingSessionForm((form) => {
        if (form.plan_id !== String(exercise.plan_id)) return form;
        const exerciseId = String(exercise.id);
        const currentSets = form.sets.filter((set) => set.exercise_id === exerciseId);
        // A plan change can resize the generated rows in an otherwise untouched draft.
        if (currentSets.length !== trainingSetCount(exercise) ||
            currentSets.some((set, index) => set.set_index !== String(index + 1) ||
              set.reps !== "" || set.weight_kg !== 0 || set.notes !== "")) {
          return form;
        }
        const firstIndex = form.sets.findIndex((set) => set.exercise_id === exerciseId);
        const sets = form.sets.filter((set) => set.exercise_id !== exerciseId);
        sets.splice(firstIndex, 0, ...createPlannedTrainingSets(updated));
        return { ...form, sets };
      });
    });
  }

  async function removeTrainingExercise(exerciseId: number) {
    if (!window.confirm("Übung aus dem Trainingsplan entfernen?")) {
      return;
    }
    await runAction(async () => {
      await deleteTrainingExercise(exerciseId);
      setTrainingSessionForm((form) => ({
        ...form,
        sets: form.sets.filter((set) => Number(set.exercise_id) !== exerciseId),
      }));
    });
  }

  async function submitTrainingSession(event: FormEvent) {
    event.preventDefault();
    const planId = Number(trainingSessionForm.plan_id);
    const plan = trainingPlans.find((item) => item.id === planId);
    if (!plan) {
      setApiError("Bitte einen Trainingsplan auswählen.");
      return;
    }

    const enteredSets = trainingSessionForm.sets.filter(
      (set) => Number(set.exercise_id) > 0 && Math.trunc(toNumber(set.reps, 0)) > 0,
    );
    if (enteredSets.length === 0) {
      setApiError("Bitte mindestens eine Übung mit Wiederholungen erfassen.");
      return;
    }

    const enteredExerciseIds = new Set(enteredSets.map((set) => set.exercise_id));
    const alternativeIds = new Map<number, number>();
    for (const exercise of plan.exercises) {
      const key = String(exercise.id);
      const choice = trainingSessionForm.alternative_exercises?.[key];
      if (choice === undefined || !enteredExerciseIds.has(key)) continue;
      const alternative = resolveTrainingAlternative(choice, trainingExerciseDefinitions, exercise);
      if (!alternative) {
        setApiError("Bitte eine alternative Übung aus den Stammdaten auswählen.");
        return;
      }
      alternativeIds.set(exercise.id, alternative.id);
    }

    const exerciseSetCounts = new Map<number, number>();
    const sets = enteredSets.map((set) => {
      const exerciseId = Number(set.exercise_id);
      const setIndex = (exerciseSetCounts.get(exerciseId) ?? 0) + 1;
      exerciseSetCounts.set(exerciseId, setIndex);
      return {
        exercise_id: exerciseId,
        alternative_exercise_definition_id: alternativeIds.get(exerciseId) ?? null,
        set_index: setIndex,
        weight_kg: Number.isFinite(set.weight_kg) ? set.weight_kg : 0,
        reps: Math.trunc(toNumber(set.reps, 0)),
        notes: optionalText(set.notes),
      };
    });

    try {
      setApiError(null);
      await createTrainingSession({
        plan_id: planId,
        trained_at: `${trainingSessionForm.date}T12:00:00`,
        notes: null,
        user_id: userId,
        sets,
        calendar_event_id: trainingSessionForm.calendar_event_id ?? null,
        calendar_occurrence_start_at: trainingSessionForm.calendar_occurrence_start_at ?? null,
      });
      setTrainingSessionForm(createTrainingSessionFormForPlan(plan));
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  async function removeTrainingSession(sessionId: number) {
    if (!window.confirm("Trainingseinheit loeschen?")) {
      return;
    }
    await runAction(() => deleteTrainingSession(sessionId));
  }

  async function submitCalendarGroup(event: FormEvent) {
    event.preventDefault();
    try {
      setApiError(null);
      const payload = {
        name: calendarGroupForm.name,
        color: calendarGroupForm.color,
        suppresses_group_ids: calendarGroupForm.suppresses_group_ids,
        hide_from_dashboard_and_month:
          calendarGroupForm.hide_from_dashboard_and_month,
        user_id: userId,
      } satisfies CalendarGroupCreate;
      if (editingCalendarGroupId === null) {
        await createCalendarGroup(payload);
      } else {
        await updateCalendarGroup(editingCalendarGroupId, payload);
      }
      setCalendarGroupForm(initialCalendarGroupForm);
      setEditingCalendarGroupId(null);
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  function startEditingCalendarGroup(group: CalendarGroup) {
    setCalendarGroupForm({
      name: group.name,
      color: group.color,
      suppresses_group_ids: group.suppresses_group_ids ?? [],
      hide_from_dashboard_and_month:
        group.hide_from_dashboard_and_month ?? false,
    });
    setEditingCalendarGroupId(group.id);
  }

  function cancelEditingCalendarGroup() {
    setCalendarGroupForm(initialCalendarGroupForm);
    setEditingCalendarGroupId(null);
  }

  async function removeCalendarGroup(groupId: number) {
    await runAction(async () => {
      await deleteCalendarGroup(groupId);
      if (editingCalendarGroupId === groupId) {
        cancelEditingCalendarGroup();
      }
    });
  }

  function toggleCalendarGroup(groupId: number) {
    setHiddenCalendarGroupIds((current) =>
      current.includes(groupId)
        ? current.filter((id) => id !== groupId)
        : [...current, groupId],
    );
  }

  async function submitUser(event: FormEvent) {
    event.preventDefault();
    try {
      setApiError(null);
      const payload = userPayloadFromForm(userForm);
      const user =
        editingUserId === null
          ? await createUser(payload)
          : await updateUser(editingUserId, payload);
      setUserForm(initialUserForm);
      setEditingUserId(null);
      setUserId(user.id);
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  async function submitUserSettings(event: FormEvent) {
    event.preventDefault();
    if (!activeUser) {
      return;
    }
    try {
      setApiError(null);
      await updateUser(activeUser.id, userSettingsPayloadFromForm(userSettingsForm));
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  async function submitCsvImport(event: FormEvent) {
    event.preventDefault();
    try {
      setApiError(null);
      setCsvImportRunning(true);
      const result = await importGrocyCsv(csvImportForm.dryRun);
      setCsvImportResult(result);
      if (!csvImportForm.dryRun) {
        await loadData();
      }
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    } finally {
      setCsvImportRunning(false);
    }
  }

  async function submitGrocyCsvUpload(event: FormEvent) {
    event.preventDefault();
    if (grocyUploadFiles.length === 0) {
      setApiError("Bitte Grocy-CSV-Dateien oder ein ZIP auswaehlen.");
      return;
    }

    try {
      setApiError(null);
      setCsvImportRunning(true);
      const result = await importGrocyCsvUpload(
        grocyUploadFiles,
        csvImportForm.dryRun,
      );
      setCsvImportResult(result);
      if (!csvImportForm.dryRun) {
        await loadData();
      }
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    } finally {
      setCsvImportRunning(false);
    }
  }

  function downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function downloadRecipeBackup(recipe: Recipe) {
    if (recipeActionInFlight.current) return;
    recipeActionInFlight.current = true;
    setRecipeActionRunning(true);
    setRecipeTransferMessage("");
    try {
      setApiError(null);
      downloadBlob(await exportRecipeBackup(recipe.id), `noko-rezept-${recipe.id}.db`);
      setRecipeTransferMessage(`Rezeptdatei fuer "${recipe.name}" heruntergeladen.`);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Rezept konnte nicht exportiert werden.");
    } finally {
      recipeActionInFlight.current = false;
      setRecipeActionRunning(false);
    }
  }

  async function downloadDatabaseBackup() {
    try {
      setApiError(null);
      setDatabaseTransferRunning(true);
      downloadBlob(await exportDatabaseBackup(), `noko-tracker-${getLocalDate()}.db`);
      setDatabaseTransferMessage("Datenbank-Download gestartet.");
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    } finally {
      setDatabaseTransferRunning(false);
    }
  }

  async function submitDatabaseImport(event: FormEvent, options: DatabaseImportOptions) {
    event.preventDefault();
    if (!databaseImportFile) {
      setApiError("Bitte eine Datenbankdatei auswaehlen.");
      return;
    }
    if (
      !window.confirm(
        options.mode === "selected"
            ? `${options.groups.length} ausgewaehlte(r) Datenbereich(e) werden ersetzt. Nicht ausgewaehlte Bereiche bleiben erhalten; benoetigte Stammdaten werden gegebenenfalls ergaenzt. Vorher wird ein Backup erstellt. Fortfahren?`
            : "Die gesamte aktuelle Datenbank wird ersetzt. Vorher wird automatisch ein Backup erstellt. Fortfahren?",
      )
    ) {
      return;
    }

    try {
      setApiError(null);
      setDatabaseTransferRunning(true);
      const result = await importDatabaseBackup(databaseImportFile, options);
      setDatabaseTransferResult(result);
      setDatabaseTransferMessage(result.message);
      setDatabaseImportFile(null);
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    } finally {
      setDatabaseTransferRunning(false);
    }
  }

  function startEditingUser(user: User) {
    setUserForm(userFormFromUser(user));
    setEditingUserId(user.id);
    setActivePage("settings");
  }

  function cancelEditingUser() {
    setUserForm(initialUserForm);
    setEditingUserId(null);
  }

  async function removeUser(user: User) {
    try {
      setApiError(null);
      const remainingUsers = users.filter((item) => item.id !== user.id);
      await deleteUser(user.id);
      setUsers(remainingUsers);
      if (user.id === userId && remainingUsers.length > 0) {
        setUserId(remainingUsers[0].id);
        return;
      }
      await loadData();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
    }
  }

  async function runAction(action: () => Promise<unknown>) {
    try {
      setApiError(null);
      await action();
      await loadData();
      return true;
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API-Fehler");
      return false;
    }
  }

  function selectMasterDataTab(tab: MasterDataTab) {
    setActiveMasterDataTab(tab);
    setMasterDataOpen(true);
    setActivePage("masterData");
    setMobileMenuOpen(false);
  }

  function navigateToPage(page: Page, occurrenceKey: string | null = null) {
    setInitialCalendarOccurrenceKey(occurrenceKey);
    setActivePage(page);
    setMobileMenuOpen(false);
  }

  const SettingsIcon = settingsNavigationItem.icon;

  if (!session || (!session.is_admin && session.user_id === null)) {
    return <main className="section" style={{ margin: "2rem auto", maxWidth: 640 }}>
      <h1>NokoTracker</h1>
      {!session ? <p>{apiError ?? "Anmeldung wird geprueft …"}</p> : <>
        <p>Dein Home-Assistant-Konto ist noch keinem NokoTracker-Profil zugeordnet.</p>
        {!session.admin_configured && <p>Trage zuerst in der HA-Add-on-Konfiguration unter „admin_username“ den HA-Anmeldenamen des Administrators ein und starte das Add-on neu.</p>}
        {session.ha_username && <p>Dein HA-Anmeldename: <code>{session.ha_username}</code>. Falls du der Administrator bist, trage diesen Wert unter „admin_username“ ein und starte das Add-on neu. Der unten links angezeigte Profilname kann davon abweichen.</p>}
        <p>Der Administrator kann dein vorhandenes Profil in den Einstellungen mit dieser HA-Benutzer-ID verbinden:</p>
        <code style={{ overflowWrap: "anywhere" }}>{session.ha_user_id}</code>
      </>}
      <button className="button primary" type="button" onClick={() => void loadData()}>Erneut pruefen</button>
    </main>;
  }

  const healthTestOpen = activePage === betaNavigationItem.id && session.is_admin;

  return (
    <div
      className="app-shell"
      data-ingress-reset={ingressFocusResetTick}
      data-page={activePage}
      data-sidebar={sidebarCollapsed ? "collapsed" : "expanded"}
      data-theme={appliedTheme}
    >
      <header className="mobile-app-bar">
        <div className="mobile-app-title">
          <strong>NokoTracker</strong>
          <span>{pageTitle}</span>
        </div>
        <button
          aria-controls="primary-navigation"
          aria-expanded={mobileMenuOpen}
          aria-label={mobileMenuOpen ? "Menue schliessen" : "Menue oeffnen"}
          className="mobile-menu-button"
          onClick={() => setMobileMenuOpen((open) => !open)}
          type="button"
        >
          {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </header>

      <button
        aria-label="Menue schliessen"
        className={`mobile-menu-backdrop ${mobileMenuOpen ? "open" : ""}`}
        onClick={() => setMobileMenuOpen(false)}
        type="button"
      />

      <aside
        className={`sidebar ${mobileMenuOpen ? "open" : ""}`}
        id="primary-navigation"
      >
        <div className="sidebar-mobile-head">
          <span>Navigation</span>
          <button
            aria-label="Menue schliessen"
            className="mobile-menu-button"
            onClick={() => setMobileMenuOpen(false)}
            type="button"
          >
            <X size={22} />
          </button>
        </div>
        <div className="brand">
          <div className="brand-mark">
            <Utensils size={22} />
          </div>
          <div>
            <strong>Heim-ERP</strong>
            <span>Haushalt</span>
          </div>
        </div>

        <nav className="nav-list" aria-label="Navigation">
          {navigation.map(({ id, label, icon: Icon }) => (
            <button
              className={`nav-item ${activePage === id ? "active" : ""}`}
              key={id}
              onClick={() => navigateToPage(id)}
              title={label}
              type="button"
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-secondary-nav">
          <button
            className={`nav-item ${
              activePage === settingsNavigationItem.id ? "active" : ""
            }`}
            onClick={() => navigateToPage(settingsNavigationItem.id)}
            title={settingsNavigationItem.label}
            type="button"
          >
            <SettingsIcon size={18} />
            <span>{settingsNavigationItem.label}</span>
          </button>
        </div>

        <div className="sidebar-master-data">
          <button
            className={`sidebar-master-toggle ${
              activePage === "masterData" ? "active" : ""
            }`}
            onClick={() => {
              if (sidebarCollapsed) {
                setActivePage("masterData");
                setMobileMenuOpen(false);
                return;
              }
              setMasterDataOpen((current) => !current);
            }}
            title="Stammdaten verwalten"
            type="button"
          >
            <Database size={18} />
            <span>Stammdaten verwalten</span>
            <ChevronDown size={16} />
          </button>
          {masterDataOpen && (
            <div className="sidebar-master-options">
              {masterDataTabs.map((tab) => (
                <button
                  className={`sidebar-master-option ${
                    activePage === "masterData" && activeMasterDataTab === tab.id
                      ? "active"
                      : ""
                  }`}
                  key={tab.id}
                  onClick={() => selectMasterDataTab(tab.id)}
                  title={tab.label}
                  type="button"
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>
        {session.is_admin && (
          <button
            aria-current={healthTestOpen ? "page" : undefined}
            aria-label={betaNavigationItem.label}
            className={`nav-item sidebar-beta-nav ${healthTestOpen ? "active" : ""}`}
            onClick={() => navigateToPage(betaNavigationItem.id)}
            title={betaNavigationItem.label}
            type="button"
          >
            <FlaskConical aria-hidden="true" size={18} />
            <span>{betaNavigationItem.label}</span>
          </button>
        )}
        <button
          aria-label={sidebarCollapsed ? "Sidebar ausklappen" : "Sidebar einklappen"}
          className="sidebar-collapse-button"
          onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
          title={sidebarCollapsed ? "Sidebar ausklappen" : "Sidebar einklappen"}
          type="button"
        >
          {sidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </aside>

      <main className={`content ${activePage === "nutrition" ? "nutrition-content" : ""}`}>
        <header className="topbar">
          <div>
            <p className="eyebrow">NokoTracker</p>
            <h1>{pageTitle}</h1>
          </div>
          <div className="topbar-actions">
            <label className="compact-field">
              <span>User</span>
              <select
                onChange={(event) => setUserId(toNumber(event.target.value, 1))}
                value={userId}
              >
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.username}
                  </option>
                ))}
              </select>
            </label>
            <button className="button secondary" onClick={loadData} type="button">
              <RefreshCw size={16} />
              Aktualisieren
            </button>
          </div>
        </header>

        {apiError && (
          <div className="notice error">
            <AlertTriangle size={18} />
            <span>{apiError}</span>
          </div>
        )}

        {loading && <div className={activePage === "calendar" ? "loading-bar calendar-loading-bar" : "loading-bar"} />}

        {activePage === "dashboard" && (
          <DashboardPage
            nutrition={nutrition}
            onNavigate={navigateToPage}
            onOpenOccurrence={openDashboardOccurrence}
            onToggleTodo={toggleTodo}
            onCheckShopping={toggleShoppingItem}
            openShoppingList={openShoppingList}
            openTodos={openTodos}
            productUnits={productUnits}
            todaysEvents={todaysEvents}
          />
        )}

        {activePage === "todos" && (
          <TodoPage
            editingTodoId={editingTodoId}
            form={todoForm}
            onCancelEdit={cancelEditingTodo}
            onDelete={removeTodo}
            onEdit={startEditingTodo}
            onFormChange={setTodoForm}
            onSubmit={submitTodo}
            onToggle={toggleTodo}
            todos={todoEvents}
          />
        )}

        {activePage === "calendar" && (
          <CalendarPage
            userId={userId}
            timezone={calendarTimezone}
            onTimezoneChange={setCalendarTimezone}
            onImported={loadData}
            icsError={icsError}
            deletionError={apiError}
            icsSources={calendarEvents.filter(event => event.is_ics)}
            events={calendarVisibleEvents}
            groups={calendarGroups}
            groupForm={calendarGroupForm}
            hiddenGroupIds={hiddenCalendarGroupIds}
            initialOccurrenceKey={initialCalendarOccurrenceKey}
            editingGroupId={editingCalendarGroupId}
            editingEventId={editingCalendarEventId}
            form={calendarForm}
            onCancelEdit={cancelEditingCalendarEntry}
            onCancelGroupEdit={cancelEditingCalendarGroup}
            onDateChange={selectCalendarDate}
            onDeleteGroup={removeCalendarGroup}
            onDeleteOccurrence={removeCalendarOccurrence}
            onDeleteSeries={removeCalendarSeries}
            onEdit={startEditingCalendarEntry}
            onEditGroup={startEditingCalendarGroup}
            onFormChange={setCalendarForm}
            onGroupFormChange={setCalendarGroupForm}
            onGroupSubmit={submitCalendarGroup}
            onSubmit={submitCalendarEntry}
            onToggleGroup={toggleCalendarGroup}
            onToggleTask={(event) =>
              runAction(() =>
                updateCalendarEvent(event.id, {
                  is_completed: !event.is_completed,
                }),
              )
            }
            onViewChange={setCalendarView}
            selectedDate={calendarDate}
            view={calendarView}
            trainingPlans={trainingPlans}
            trainingSessions={trainingSessions}
            trainingScheduleBusy={trainingScheduleBusy}
            onStartTraining={startScheduledTraining}
            onShiftTraining={shiftTrainingOccurrence}
            onUndoTrainingShift={undoTrainingShift}
          />
        )}

        {activePage === "foods" && (
          <InventoryPage
            activeMasterDataTab={activeMasterDataTab}
            categories={inventoryCategories}
            editingFoodId={editingFoodId}
            editingItemId={editingInventoryItemId}
            editingProductGroupId={editingProductGroupId}
            editingProductUnitId={editingProductUnitId}
            editingStorageLocationId={editingStorageLocationId}
            foodForm={foodForm}
            foods={foods}
            form={inventoryForm}
            inventory={filteredInventory}
            inventoryCategory={inventoryCategory}
            inventoryCreateOpen={inventoryCreateOpen}
            inventoryDecreaseBusy={inventoryDecreaseBusy}
            inventoryError={apiError}
            inventorySearch={inventorySearch}
            inventoryStatus={inventoryStatus}
            inventoryWarnings={warnings}
            masterProductGroupForm={masterProductGroupForm}
            masterProductUnitForm={masterProductUnitForm}
            onCancelEditingFood={cancelEditingFood}
            onCancelEditingProductGroup={cancelEditingProductGroup}
            onCancelEditingProductUnit={cancelEditingProductUnit}
            onCancelEditingStorageLocation={cancelEditingStorageLocation}
            onCancelEdit={cancelEditingInventoryItem}
            onCategoryChange={setInventoryCategory}
            onCreateInventoryItem={startCreatingInventoryItem}
            onDelete={removeInventoryItem}
            onDeleteFood={removeFood}
            onDeleteProductGroup={removeProductGroup}
            onDeleteProductUnit={removeProductUnit}
            onDeleteStorageLocation={removeStorageLocation}
            onDecrease={decreaseInventory}
            onEdit={startEditingInventoryItem}
            onEditFood={startEditingFood}
            onEditProductGroup={startEditingProductGroup}
            onEditProductUnit={startEditingProductUnit}
            onEditStorageLocation={startEditingStorageLocation}
            onFoodFormChange={setFoodForm}
            onFormChange={setInventoryForm}
            onGroupDelete={(id) => runAction(() => deleteProductGroup(id))}
            onGroupFormChange={setProductGroupForm}
            onGroupSubmit={submitProductGroup}
            onIncrease={(id) => runAction(() => increaseInventoryItem(id, 1))}
            onMasterProductGroupFormChange={setMasterProductGroupForm}
            onMasterProductGroupSubmit={submitMasterProductGroup}
            onMasterProductUnitFormChange={setMasterProductUnitForm}
            onMasterProductUnitSubmit={submitMasterProductUnit}
            onReceiptBook={submitReceiptImport}
            onReceiptPreview={previewReceiptImportFile}
            onSearchChange={setInventorySearch}
            onStorageLocationFormChange={setStorageLocationForm}
            onStorageLocationSubmit={submitStorageLocation}
            onStatusChange={setInventoryStatus}
            onFoodSubmit={submitFood}
            onSubmit={submitInventory}
            onUnitDelete={(id) => runAction(() => deleteProductUnit(id))}
            onUnitFormChange={setProductUnitForm}
            onUnitSubmit={submitProductUnit}
            productGroupForm={productGroupForm}
            productGroups={productGroups}
            productUnitForm={productUnitForm}
            productUnits={productUnits}
            storageLocationForm={storageLocationForm}
            storageLocations={storageLocations}
          />
        )}

        {inventoryRemoval && (
          <InventoryUnderflowDialog
            item={inventoryRemoval.item}
            error={apiError}
            onCancel={() => setInventoryRemoval(null)}
            onConfirm={() => removeInventoryItem(inventoryRemoval.item.id, inventoryRemoval.expectedUpdatedAt)}
          />
        )}

        {activePage === "masterData" && !recipeMasterDataOpen && (
          <section className="section master-data-main-section">
            {activeMasterDataTab === "exercises" ? (
              <TrainingExerciseMaster
                key={userId}
                exercises={trainingExerciseDefinitions}
                onDelete={(id) => runAction(() => deleteTrainingExerciseDefinition(id))}
                onSave={(values, id) => runAction(() => id === null
                  ? createTrainingExerciseDefinition(userId, values)
                  : updateTrainingExerciseDefinition(id, values))}
              />
            ) : activeMasterDataTab === "training" ? (
              <TrainingPlanningPanel
                key={userId}
                editingPlanId={editingTrainingPlanId}
                exerciseDefinitions={trainingExerciseDefinitions}
                exerciseForm={trainingExerciseForm}
                onCancelPlanEdit={cancelEditingTrainingPlan}
                onDeleteExercise={removeTrainingExercise}
                onDeletePlan={removeTrainingPlan}
                onDeleteSession={removeTrainingSession}
                onEditPlan={startEditingTrainingPlan}
                onExerciseFormChange={setTrainingExerciseForm}
                onExerciseSubmit={submitTrainingExercise}
                onSaveSetCount={saveTrainingExerciseSetCount}
                onManageExercises={() => selectMasterDataTab("exercises")}
                onPlanFormChange={setTrainingPlanForm}
                onPlanSubmit={submitTrainingPlan}
                planForm={trainingPlanForm}
                plans={trainingPlans}
                selectedPlanId={trainingSessionForm.plan_id}
                sessions={trainingSessions}
              />
            ) : (
              <MasterDataPanel
                onCreateFoodFromBarcode={createFoodFromBarcode}
                activeTab={activeMasterDataTab}
                foodError={apiError}
                editingFoodId={editingFoodId}
                editingProductGroupId={editingProductGroupId}
                editingProductUnitId={editingProductUnitId}
                editingStorageLocationId={editingStorageLocationId}
                foodForm={foodForm}
                foods={masterDataFoods}
                onCancelEditingFood={cancelEditingFood}
                onCancelEditingProductGroup={cancelEditingProductGroup}
                onCancelEditingProductUnit={cancelEditingProductUnit}
                onCancelEditingStorageLocation={cancelEditingStorageLocation}
                onDeleteFood={removeFood}
                onDeleteProductGroup={removeProductGroup}
                onDeleteProductUnit={removeProductUnit}
                onDeleteStorageLocation={removeStorageLocation}
                onEditFood={startEditingFood}
                onEditProductGroup={startEditingProductGroup}
                onEditProductUnit={startEditingProductUnit}
                onEditStorageLocation={startEditingStorageLocation}
                onFoodFormChange={setFoodForm}
                onFoodSubmit={submitFood}
                onProductGroupFormChange={setMasterProductGroupForm}
                onProductGroupSubmit={submitMasterProductGroup}
                onProductUnitFormChange={setMasterProductUnitForm}
                onProductUnitSubmit={submitMasterProductUnit}
                onStoreFood={startStoringFood}
                onStorageLocationFormChange={setStorageLocationForm}
                onStorageLocationSubmit={submitStorageLocation}
                productGroupForm={masterProductGroupForm}
                productGroups={productGroups}
                productUnitForm={masterProductUnitForm}
                productUnits={productUnits}
                showTabs={false}
                storageLocationForm={storageLocationForm}
                storageLocations={storageLocations}
              />
            )}
          </section>
        )}

        {healthTestOpen && (
          <>
            {activeUser && <NutritionTestCards key={activeUser.id} profile={activeUser} onSaved={loadData} />}
            <section className="section">
              <div className="section-header">
                <h2>Test Health dashboard</h2>
              </div>
              <HealthTestPage key={session.ha_user_id ?? "local"} />
            </section>
          </>
        )}

        {(activePage === "recipes" || recipeMasterDataOpen) && (
          <RecipesPage
            editingRecipeId={editingRecipeId}
            editorOpen={recipeEditorOpen}
            foods={foods}
            form={recipeForm}
            ingredientForms={recipeIngredientForms}
            mealLogs={mealLogs}
            onCalculate={toggleRecipeNutrition}
            onDeleteIngredient={removeRecipeIngredient}
            onDeletePendingIngredient={removePendingRecipeIngredient}
            onDeleteRecipe={removeRecipe}
            onCloseEditor={closeRecipeEditor}
            onCreateRecipe={startCreatingRecipe}
            onEditRecipe={startEditingRecipe}
            onExportRecipe={session.is_admin ? downloadRecipeBackup : undefined}
            onDuplicateRecipe={duplicateRecipeAndEdit}
            canImportRecipes={session.is_admin}
            onRecipesImported={loadData}
            transferBusy={recipeActionRunning}
            transferMessage={recipeTransferMessage}
            onFormChange={setRecipeForm}
            onIngredientAmountChange={updateRecipeIngredientAmount}
            onIngredientFormChange={updateRecipeIngredientForm}
            onIngredientSubmit={submitRecipeIngredient}
            onPendingIngredientAmountChange={updatePendingRecipeIngredientAmount}
            onPrepareRecipe={prepareRecipeFromInventory}
            onSchedulePreparedRecipeServings={schedulePreparedRecipeServings}
            onRecipeStepAdd={addRecipeStep}
            onRecipeStepDraftChange={setRecipeStepDraft}
            onRecipeStepRemove={removeRecipeStep}
            onSyncShoppingList={syncRecipeIngredients}
            onSubmit={submitRecipe}
            pendingIngredients={pendingRecipeIngredients}
            productUnits={productUnits}
            recipeStepDraft={recipeStepDraft}
            recipeNutrition={recipeNutrition}
            recipes={recipes}
            title={recipeMasterDataOpen ? "Rezepte" : "Gerichte"}
            userId={userId}
          />
        )}

        {activePage === "nutrition" && (
          <NutritionPage
            editingMealLogId={editingMealLogId}
            foods={foods}
            form={mealForm}
            inventory={inventory}
            mealLogs={mealLogs}
            nutrition={nutrition}
            editingWeightEntryId={editingWeightEntryId}
            onCancelEdit={cancelEditingMealLog}
            onCancelWeightEdit={cancelEditingWeightEntry}
            onDateChange={setSelectedDate}
            onDelete={removeMealLog}
            onDeleteWeightEntry={removeWeightEntry}
            onEdit={startEditingMealLog}
            onEditWeightEntry={startEditingWeightEntry}
            onFormChange={setMealForm}
            onDeductMealLogInventory={(mealLogId) =>
              runAction(() => deductMealLogInventory(mealLogId))
            }
            onMealPrepChange={updateMealPrepSlot}
            onTransfer={transferMealLog}
            onSubmit={submitMeal}
            onWeightFormChange={setWeightForm}
            onWeightSubmit={submitWeightEntry}
            productUnits={productUnits}
            recipes={recipes}
            selectedDate={selectedDate}
            userId={userId}
            weightEntries={weightEntries}
            weightForm={weightForm}
          />
        )}

        {activePage === "training" && (
          <>
          <TrainingSchedulePanel
            events={calendarVisibleEvents}
            groups={calendarGroups}
            plans={trainingPlans}
            sessions={trainingSessions}
            busy={trainingScheduleBusy}
            onStart={startScheduledTraining}
            onShift={shiftTrainingOccurrence}
            onUndo={undoTrainingShift}
            onSchedule={scheduleTrainingPlan}
          />
          <TrainingPage
            editorRef={trainingEditorRef}
            exerciseDefinitions={trainingExerciseDefinitions}
            onDeleteSession={removeTrainingSession}
            onSessionFormChange={setTrainingSessionForm}
            onSessionSubmit={submitTrainingSession}
            plans={trainingPlans}
            sessionForm={trainingSessionForm}
            sessions={trainingSessions}
            userId={userId}
          />
          </>
        )}

        {activePage === "shopping" && (
          <ShoppingPage
            foods={foods}
            form={shoppingForm}
            items={shoppingList}
            onImportToInventory={importShoppingItemsToInventory}
            onCheck={toggleShoppingItem}
            onDelete={(id) => runAction(() => deleteShoppingListItem(id))}
            onIncrease={increaseShoppingItemQuantity}
            onFormChange={setShoppingForm}
            onGenerate={() => runAction(generateShoppingListFromLowStock)}
            productUnits={productUnits}
            onSubmit={submitShoppingItem}
          />
        )}

        {activePage === "settings" && (
          <SettingsPage
            session={session}
            activeUser={activeUser}
            apiBaseUrl={API_BASE_URL}
            csvImportForm={csvImportForm}
            csvImportResult={csvImportResult}
            csvImportRunning={csvImportRunning}
            databaseImportFile={databaseImportFile}
            databaseTransferMessage={databaseTransferMessage}
            databaseTransferResult={databaseTransferResult}
            databaseTransferRunning={databaseTransferRunning}
            form={userForm}
            editingUserId={editingUserId}
            grocyUploadFiles={grocyUploadFiles}
            onCancelEditing={cancelEditingUser}
            onCsvImportFormChange={setCsvImportForm}
            onCsvImportSubmit={submitCsvImport}
            onDatabaseBusyChange={setDatabaseTransferRunning}
            onDatabaseExport={() => void downloadDatabaseBackup()}
            onDatabaseImportFileChange={setDatabaseImportFile}
            onDatabaseImportSubmit={submitDatabaseImport}
            onDelete={removeUser}
            onEdit={startEditingUser}
            onFormChange={setUserForm}
            onGrocyUploadFilesChange={setGrocyUploadFiles}
            onGrocyUploadSubmit={submitGrocyCsvUpload}
            onSettingsFormChange={setUserSettingsForm}
            onSettingsSubmit={submitUserSettings}
            onSubmit={submitUser}
            onUserIdChange={setUserId}
            settingsForm={userSettingsForm}
            userId={userId}
            users={users}
          />
        )}
      </main>
    </div>
  );
}

function DashboardPage({
  nutrition,
  onNavigate,
  onOpenOccurrence,
  onToggleTodo,
  onCheckShopping,
  openShoppingList,
  openTodos,
  productUnits,
  todaysEvents,
}: {
  nutrition: NutritionDay;
  onNavigate: (page: Page) => void;
  onOpenOccurrence: (occurrence: CalendarOccurrence) => void;
  onToggleTodo: (todo: CalendarEvent) => Promise<unknown>;
  onCheckShopping: (item: ShoppingListItem) => Promise<unknown>;
  openShoppingList: ShoppingListItem[];
  openTodos: CalendarEvent[];
  productUnits: ProductUnit[];
  todaysEvents: CalendarOccurrence[];
}) {
  const pendingRef = useRef(new Set<string>());
  const [pending, setPending] = useState(new Set<string>());

  async function complete(key: string, action: () => Promise<unknown>) {
    if (pendingRef.current.has(key)) return;
    pendingRef.current.add(key);
    setPending(new Set(pendingRef.current));
    try {
      await action();
    } finally {
      pendingRef.current.delete(key);
      setPending(new Set(pendingRef.current));
    }
  }

  return (
    <div className="page-grid dashboard-clean-page">
      <section className="section dashboard-nutrition-panel">
        <div className="section-header">
          <div>
            <p className="eyebrow">Heute</p>
            <h2>Aktuelle Nährwerte</h2>
          </div>
          <button
            className="button secondary"
            onClick={() => onNavigate("nutrition")}
            type="button"
          >
            <Gauge size={16} />
            Kalorientracker
          </button>
        </div>
        <div className="dashboard-nutrition-grid" aria-label="Nährwerte heute">
        {macroMeta.map((macro) => (
          <button
            className={`dashboard-nutrition-card dashboard-link-card ${macro.tone}`}
            key={macro.key}
            onClick={() => onNavigate("nutrition")}
            type="button"
          >
            <div>
              <span>{macro.label}</span>
              <strong>
                {formatMacroAmount(nutrition.totals[macro.key], macro.key)}
                <small>{macro.unit}</small>
              </strong>
            </div>
            <div className="progress-track" aria-hidden="true">
              <span
                className={`progress-fill ${macro.tone}`}
                style={{
                  width: `${Math.min(nutrition.percentages[macro.key], 100)}%`,
                }}
              />
            </div>
            <em>
              {formatMacroAmount(nutrition.remaining[macro.key], macro.key)} {macro.unit} offen
            </em>
          </button>
        ))}
        </div>
      </section>
      <section className="dashboard-focus-grid">
        <Panel title="Termine">
          <div className="list-stack">
            {todaysEvents.length === 0 ? (
              <button
                className="empty-state dashboard-empty-link"
                onClick={() => onNavigate("calendar")}
                type="button"
              >
                Keine Termine heute
              </button>
            ) : (
              todaysEvents.slice(0, 6).map((occurrence) => (
                <button
                  className="list-row dashboard-list-link"
                  key={occurrence.key}
                  onClick={() => onOpenOccurrence(occurrence)}
                  type="button"
                >
                  {occurrence.trainingPlanId ? <Dumbbell size={18} /> : <CalendarDays size={18} />}
                  <div>
                    <strong>{formatOccurrenceTitle(occurrence)}</strong>
                    <span>{formatOccurrenceTime(occurrence)}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </Panel>

        <Panel title="ToDo Tracker">
          <div className="list-stack">
            {openTodos.length === 0 ? (
              <button
                className="empty-state dashboard-empty-link"
                onClick={() => onNavigate("todos")}
                type="button"
              >
                Keine offenen ToDos
              </button>
            ) : (
              openTodos.slice(0, 6).map((todo) => (
                <div className="list-row dashboard-check-row" key={todo.id}>
                  <button className="check-button" type="button" title="ToDo erledigen"
                    aria-label={`ToDo erledigen: ${todo.description ?? todo.title}`}
                    disabled={pending.has(`todo-${todo.id}`)}
                    onClick={() => void complete(`todo-${todo.id}`, () => onToggleTodo(todo))}>
                    <Circle size={18} />
                  </button>
                  <button className="dashboard-list-link dashboard-item-link" type="button" onClick={() => onNavigate("todos")}>
                    <strong>{todo.description ?? todo.title}</strong>
                  </button>
                </div>
              ))
            )}
          </div>
        </Panel>

        <Panel title="Einkaufsliste">
          <div className="list-stack">
            {openShoppingList.length === 0 ? (
              <button
                className="empty-state dashboard-empty-link"
                onClick={() => onNavigate("shopping")}
                type="button"
              >
                Keine offenen Artikel
              </button>
            ) : (
              openShoppingList.slice(0, 6).map((item) => (
                <div className="list-row dashboard-check-row" key={item.id}>
                  <button className="check-button" type="button" title="Einkaufsartikel abhaken"
                    aria-label={`Einkaufsartikel abhaken: ${item.name}`}
                    disabled={pending.has(`shopping-${item.id}`)}
                    onClick={() => void complete(`shopping-${item.id}`, () => onCheckShopping(item))}>
                    <Circle size={18} />
                  </button>
                  <button className="dashboard-list-link dashboard-item-link" type="button" onClick={() => onNavigate("shopping")}>
                    <strong>{item.name}</strong>
                    <ShoppingQuantity item={item} productUnits={productUnits} />
                  </button>
                </div>
              ))
            )}
          </div>
        </Panel>
      </section>
    </div>
  );
}

function TodoPage({
  editingTodoId,
  form,
  onCancelEdit,
  onDelete,
  onEdit,
  onFormChange,
  onSubmit,
  onToggle,
  todos,
}: {
  editingTodoId: number | null;
  form: TodoForm;
  onCancelEdit: () => void;
  onDelete: (id: number) => void;
  onEdit: (todo: CalendarEvent) => void;
  onFormChange: (value: TodoForm) => void;
  onSubmit: (event: FormEvent) => void;
  onToggle: (todo: CalendarEvent) => void;
  todos: CalendarEvent[];
}) {
  const openTodos = todos
    .filter((todo) => !todo.is_completed)
    .sort(
      (first, second) =>
        new Date(first.created_at).getTime() - new Date(second.created_at).getTime() ||
        first.title.localeCompare(second.title, "de-DE"),
    );
  const completedTodos = todos
    .filter((todo) => todo.is_completed)
    .sort(
      (first, second) =>
        new Date(second.updated_at).getTime() -
          new Date(first.updated_at).getTime() ||
        second.id - first.id,
    );

  function renderTodo(todo: CalendarEvent, completed = false) {
    const note = todo.description ?? todo.title;
    return (
      <article className={`todo-item ${completed ? "completed" : ""}`} key={todo.id}>
        <button
          className="check-button"
          onClick={() => onToggle(todo)}
          title={completed ? "Wieder oeffnen" : "Erledigen"}
          type="button"
        >
          {completed ? <CheckCircle2 size={18} /> : <Circle size={18} />}
        </button>
        <div className="todo-item-main">
          <p>{note}</p>
        </div>
        <div className="row-actions">
          <button
            className="icon-button"
            onClick={() => onEdit(todo)}
            title="Bearbeiten"
            type="button"
          >
            <Pencil size={16} />
          </button>
          <button
            className="icon-button danger"
            onClick={() => onDelete(todo.id)}
            title="Loeschen"
            type="button"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </article>
    );
  }

  return (
    <div className="todo-page">
      <section className="section todo-hero">
        <div>
          <p className="eyebrow">Aufgaben</p>
          <h2>ToDo Tracker</h2>
        </div>
        <div className="todo-summary">
          <article>
            <span>Offen</span>
            <strong>{openTodos.length}</strong>
          </article>
          <article>
            <span>Erledigt</span>
            <strong>{completedTodos.length}</strong>
          </article>
        </div>
      </section>

      <section className="section todo-workspace">
        <Panel title={editingTodoId === null ? "ToDo anlegen" : "ToDo bearbeiten"}>
          <form className="form-grid todo-form" onSubmit={onSubmit}>
            <label className="full-width">
              <span>Notiz</span>
              <textarea
                onChange={(event) =>
                  onFormChange({ ...form, notes: event.target.value })
                }
                rows={3}
                value={form.notes}
              />
            </label>
            <div className="form-actions">
              {editingTodoId !== null && (
                <button
                  className="button secondary"
                  onClick={onCancelEdit}
                  type="button"
                >
                  Abbrechen
                </button>
              )}
              <button className="button primary" type="submit">
                <Check size={16} />
                Speichern
              </button>
            </div>
          </form>
        </Panel>

        <Panel title="Offene ToDos">
          <div className="todo-list">
            {openTodos.length === 0 ? (
              <EmptyState label="Keine offenen ToDos" />
            ) : (
              openTodos.map((todo) => renderTodo(todo))
            )}
          </div>
        </Panel>
      </section>

      <section className="section">
        <div className="section-header">
          <div>
            <p className="eyebrow">Verlauf</p>
            <h2>Erledigte Tasks</h2>
          </div>
        </div>
        <div className="todo-list">
          {completedTodos.length === 0 ? (
            <EmptyState label="Noch keine erledigten Tasks" />
          ) : (
            completedTodos.map((todo) => renderTodo(todo, true))
          )}
        </div>
      </section>
    </div>
  );
}

function sortTrainingSessionsNewestFirst(sessions: TrainingSession[]) {
  return [...sessions].sort((first, second) => {
    const dateDistance =
      new Date(second.trained_at).getTime() - new Date(first.trained_at).getTime();
    return dateDistance || second.id - first.id;
  });
}

type TrainingSessionSetGroup = {
  exerciseId: number;
  exerciseName: string;
  alternativeName?: string | null;
  sets: TrainingSession["sets"];
};

function groupTrainingSessionSets(session: TrainingSession): TrainingSessionSetGroup[] {
  const groups = new Map<number, TrainingSessionSetGroup>();
  for (const set of [...session.sets].sort((first, second) => first.id - second.id)) {
    const exerciseId = set.exercise_id;
    const group = groups.get(exerciseId);
    if (group) {
      group.sets.push(set);
    } else {
      groups.set(exerciseId, {
        exerciseId,
        exerciseName: set.exercise.name,
        alternativeName: trainingAlternativeExercise(set)?.name,
        sets: [set],
      });
    }
  }

  return Array.from(groups.values()).map((group) => ({
    ...group,
    sets: [...group.sets].sort(
      (first, second) => first.set_index - second.set_index || first.id - second.id,
    ),
  }));
}

function TrainingSessionExercises({ session }: { session: TrainingSession }) {
  return (
    <div className="training-session-exercises">
      {session.notes && <p className="training-session-note">{session.notes}</p>}
      {groupTrainingSessionSets(session).map((group) => (
        <section key={group.exerciseId}>
          <h3>{group.alternativeName || group.exerciseName}</h3>
          {group.alternativeName && (
            <small className="training-substitution">statt {group.exerciseName}</small>
          )}
          <ul className="training-session-set-list">
            {group.sets.map((set) => (
              <li key={set.id}>
                <strong>Satz {set.set_index}</strong>
                <span>{formatNumber(set.weight_kg)} kg</span>
                <span>{set.reps} Wdh.</span>
                {set.notes && <span className="training-session-note">{set.notes}</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function TrainingSessionRow({
  onDeleteSession,
  session,
}: {
  onDeleteSession: (id: number) => void;
  session: TrainingSession;
}) {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const date = getLocalDate(new Date(session.trained_at));
  const dateLabel = formatDate(date);
  const planName = session.plan.name;
  const hasAlternative = session.sets.some((set) => trainingAlternativeExercise(set) !== null);

  return (
    <>
      <tr className="training-session-row">
        <th scope="row"><time dateTime={date}>{dateLabel}</time></th>
        <td className="training-session-plan">
          <button
            aria-controls={expanded ? detailsId : undefined}
            aria-expanded={expanded}
            aria-label={`Details für ${planName} am ${dateLabel}${hasAlternative ? ", mit Ersatzübung" : ""}`}
            className="training-session-toggle"
            onClick={() => setExpanded((open) => !open)}
            type="button"
          >
            <ChevronRight aria-hidden="true" size={16} />
            <span>
              {planName}
              {hasAlternative && <small className="training-substitution">Mit Ersatzübung</small>}
            </span>
          </button>
        </td>
        <td className="training-session-count">{session.sets.length}</td>
      </tr>
      {expanded && (
        <tr className="training-session-details" id={detailsId}>
          <td colSpan={3}>
            <div className="training-session-detail-content">
              <TrainingSessionExercises session={session} />
              <button
                aria-label={`Einheit ${planName} vom ${dateLabel} löschen`}
                className="icon-button danger"
                onClick={() => onDeleteSession(session.id)}
                title="Einheit löschen"
                type="button"
              >
                <Trash2 aria-hidden="true" size={16} />
              </button>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function TrainingSessionTable({
  emptyLabel,
  label,
  onDeleteSession,
  sessions,
}: {
  emptyLabel: string;
  label: string;
  onDeleteSession: (id: number) => void;
  sessions: TrainingSession[];
}) {
  if (sessions.length === 0) return <EmptyState label={emptyLabel} />;

  return (
    <table aria-label={label} className="training-session-table">
      <thead>
        <tr>
          <th className="training-session-date" scope="col">Datum</th>
          <th scope="col">Plan</th>
          <th className="training-session-count" scope="col">Sätze</th>
        </tr>
      </thead>
      <tbody>
        {sessions.map((session) => (
          <TrainingSessionRow key={session.id} onDeleteSession={onDeleteSession} session={session} />
        ))}
      </tbody>
    </table>
  );
}

function TrainingHistoryPanel({ onDeleteSession, plans, sessions }: {
  onDeleteSession: (id: number) => void;
  plans: TrainingPlan[];
  sessions: TrainingSession[];
}) {
  const [spreadsheetView, setSpreadsheetView] = useState(false);
  const [planId, setPlanId] = useState("");
  const [period, setPeriod] = useState<"recent" | "month">("recent");
  const [recentCount, setRecentCount] = useState("5");
  const [month, setMonth] = useState("");
  const planOptions = useMemo(() => {
    const options = new Map(sessions.map((session) => [session.plan_id, session.plan.name]));
    for (const plan of plans) options.set(plan.id, plan.name);
    return [...options].sort((first, second) => first[1].localeCompare(second[1], "de"));
  }, [plans, sessions]);
  const planSessions = useMemo(
    () => planId ? sessions.filter((session) => String(session.plan_id) === planId) : sessions,
    [planId, sessions],
  );
  const sessionsByMonth = useMemo(() => {
    const months = new Map<string, TrainingSession[]>();
    for (const session of planSessions) {
      const key = getLocalDate(new Date(session.trained_at)).slice(0, 7);
      const group = months.get(key) ?? [];
      group.push(session);
      months.set(key, group);
    }
    return months;
  }, [planSessions]);

  const selectedMonth = sessionsByMonth.has(month) ? month : sessionsByMonth.keys().next().value ?? "";
  const count = Number(recentCount);
  const recentLimit = Number.isSafeInteger(count) && count > 0 ? Math.min(count, 25) : 5;
  const visibleSessions = period === "month"
    ? sessionsByMonth.get(selectedMonth) ?? []
    : planSessions.slice(0, recentLimit);

  return (
    <Panel
      className="training-history-panel"
      title="Trainingsauswertung"
      actions={(
        <button className="button secondary" onClick={() => setSpreadsheetView((current) => !current)} type="button">
          {spreadsheetView ? "Kartenansicht" : "Tabellenansicht"}
        </button>
      )}
    >
      <div className="training-history-filters">
        <label>
          <span>Trainingsplan</span>
          <select onChange={(event) => setPlanId(event.target.value)} value={planId}>
            <option value="">Alle Trainingspläne</option>
            {planOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label>
          <span>Zeitraum</span>
          <select value={period} onChange={(event) => setPeriod(event.target.value === "month" ? "month" : "recent")}>
            <option value="recent">Letzte Einheiten</option>
            <option value="month">Monat</option>
          </select>
        </label>
        {period === "month" ? (
          <label>
            <span>Monat</span>
            <select disabled={sessionsByMonth.size === 0} onChange={(event) => setMonth(event.target.value)} value={selectedMonth}>
              {sessionsByMonth.size === 0 && <option value="">Kein Monat verfügbar</option>}
              {[...sessionsByMonth.keys()].map((value) => (
                <option key={value} value={value}>{formatMonth(value + "-01")}</option>
              ))}
            </select>
          </label>
        ) : (
          <label>
            <span>Anzahl der Einheiten</span>
            <input
              min={1}
              max={25}
              onBlur={() => setRecentCount(String(recentLimit))}
              onChange={(event) => setRecentCount(event.target.value)}
              step={1}
              type="number"
              value={recentCount}
            />
          </label>
        )}
      </div>
      {visibleSessions.length === 0 ? (
        <EmptyState label={sessions.length === 0 ? "Noch keine Trainingseinheiten" : "Keine Einheiten für diese Auswahl"} />
      ) : spreadsheetView ? (
        <TrainingSpreadsheetView sessions={visibleSessions} />
      ) : (
        <div aria-label="Trainingseinheiten" className="training-history-grid" role="region" tabIndex={0}>
          {visibleSessions.map((session) => {
            const date = getLocalDate(new Date(session.trained_at));
            const dateLabel = formatDate(date);
            return (
              <section className="training-history-session" key={session.id}>
                <header className="training-history-session-header">
                  <strong>{session.plan.name}</strong>
                  <time dateTime={date}>{dateLabel}</time>
                  <button
                    aria-label={session.plan.name + " vom " + dateLabel + " löschen"}
                    className="icon-button compact danger"
                    onClick={() => onDeleteSession(session.id)}
                    title="Einheit löschen"
                    type="button"
                  >
                    <Trash2 aria-hidden="true" size={16} />
                  </button>
                </header>
                <TrainingSessionExercises session={session} />
              </section>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

type TrainingExerciseHistoryResult = {
  alternativeFor?: string;
  date: string;
  key: string;
  notes?: string | null;
  planName: string;
  reps: number;
  setIndex: number;
  volume: number;
  weightKg: number;
};

type PreviousTrainingSetResult = {
  date: string;
  reps: number;
  weightKg: number;
};

function previousTrainingSetKey(
  exerciseId: number,
  setIndex: number,
  alternative: { definitionId?: number | null; name: string } | null,
) {
  const replacement = alternative?.definitionId == null
    ? `name:${normalizeTrainingExerciseName(alternative?.name ?? "")}`
    : `definition:${alternative.definitionId}`;
  return `${exerciseId}-${setIndex}-${replacement}`;
}

type TrainingExerciseHistory = {
  name: string;
  planNames: Set<string>;
  results: TrainingExerciseHistoryResult[];
  latestAlternative?: string;
  legacyAlternatives: Map<string, { name: string; results: TrainingExerciseHistoryResult[] }>;
};

const trainingExerciseResultCount = 5;

function collectTrainingExerciseHistory(plans: TrainingPlan[], sessions: TrainingSession[]) {
  const histories = new Map<string, TrainingExerciseHistory>();

  function addExerciseHistory(key: string, name: string, planName: string) {
    let history = histories.get(key);
    if (!history) {
      history = {
        name,
        planNames: new Set(),
        results: [],
        legacyAlternatives: new Map(),
      };
      histories.set(key, history);
    }
    history.planNames.add(planName);
    return history;
  }

  function addPlanExercise(exercise: TrainingExercise, planName: string) {
    const key = exercise.exercise_definition_id == null
      ? `plan-exercise:${exercise.id}`
      : `exercise:${exercise.exercise_definition_id}`;
    return addExerciseHistory(key, exercise.name, planName);
  }

  for (const plan of plans) {
    for (const exercise of plan.exercises) addPlanExercise(exercise, plan.name);
  }

  for (const session of sortTrainingSessionsNewestFirst(sessions)) {
    const date = getLocalDate(new Date(session.trained_at));
    const sets = [...session.sets].sort((first, second) => first.set_index - second.set_index || first.id - second.id);
    for (const set of sets) {
      const history = addPlanExercise(set.exercise, session.plan.name);

      const alternative = trainingAlternativeExercise(set);
      let results = history.results;
      if (alternative) {
        history.latestAlternative ??= alternative.name;
        if (alternative.definitionId == null) {
          const key = normalizeTrainingExerciseName(alternative.name);
          let legacyAlternative = history.legacyAlternatives.get(key);
          if (!legacyAlternative) {
            legacyAlternative = { name: alternative.name, results: [] };
            history.legacyAlternatives.set(key, legacyAlternative);
          }
          results = legacyAlternative.results;
        } else {
          results = addExerciseHistory(`exercise:${alternative.definitionId}`, alternative.name, session.plan.name).results;
        }
      }
      if (results.length >= trainingExerciseResultCount) continue;

      results.push({
        alternativeFor: alternative?.definitionId != null ? set.exercise.name : undefined,
        date,
        key: `${session.id}-${set.id}`,
        notes: set.notes,
        planName: session.plan.name,
        reps: set.reps,
        setIndex: set.set_index,
        volume: normalizeFractionalQuantityValue(set.weight_kg * set.reps),
        weightKg: set.weight_kg,
      });
    }
  }
  return histories;
}

function TrainingExerciseHistoryMatrix({
  plans,
  sessions,
}: {
  plans: TrainingPlan[];
  sessions: TrainingSession[];
}) {
  const rows = useMemo(() => {
    return [...collectTrainingExerciseHistory(plans, sessions)].flatMap(([key, history]) => {
      const legacyAlternatives = [...history.legacyAlternatives];
      const planNames = [...history.planNames];
      return [
        {
          key,
          name: history.name,
          planNames,
          substitution: history.latestAlternative ? `Letzter Tausch: ${history.latestAlternative}` : "",
          results: history.results,
        },
        ...legacyAlternatives.map(([nameKey, alternative]) => ({
          key: `${key}:${nameKey}`,
          name: alternative.name,
          planNames: [...new Set(alternative.results.map((result) => result.planName))],
          substitution: `statt ${history.name}`,
          results: alternative.results,
        })),
      ];
    });
  }, [plans, sessions]);

  if (rows.length === 0) {
    return <EmptyState label="Noch keine Übungen verfügbar" />;
  }

  return (
    <div className="training-history-matrix">
      <div className="training-history-head" aria-hidden="true">
        <span>Übung</span>
        {Array.from({ length: trainingExerciseResultCount }, (_, index) => (
          <span key={index}>{index + 1}</span>
        ))}
      </div>
      {rows.map(({ key, name, planNames, substitution, results }) => (
        <article className="training-history-row" key={key}>
          <div className="training-history-exercise">
            <strong title={name}>{name}</strong>
            <span title={planNames.join(", ")}>{planNames.join(", ")}</span>
            {substitution && <small className="training-substitution">{substitution}</small>}
          </div>
          {Array.from({ length: trainingExerciseResultCount }, (_, index) => {
            const result = results[index] ?? null;
            return result ? (
              <div className="training-history-result" key={result.key}>
                <strong>
                  {formatNumber(result.weightKg)} kg x {result.reps}
                </strong>
                <span>{formatDate(result.date)}</span>
                {planNames.length > 1 && <small>{result.planName}</small>}
                <small>
                  Satz {result.setIndex} | {formatNumber(result.volume)} kg
                </small>
                {result.alternativeFor && <small className="training-substitution">statt {result.alternativeFor}</small>}
                {result.notes && <small>{result.notes}</small>}
              </div>
            ) : (
              <div className="training-history-result empty" key={`empty-${index}`}>
                <span>-</span>
              </div>
            );
          })}
        </article>
      ))}
    </div>
  );
}

function TrainingExerciseMaster({
  exercises,
  onDelete,
  onSave,
}: {
  exercises: TrainingExerciseDefinition[];
  onDelete: (id: number) => Promise<boolean>;
  onSave: (values: TrainingExerciseDefinitionValues, id: number | null) => Promise<boolean>;
}) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  function editExercise(exercise?: TrainingExerciseDefinition) {
    setEditingId(exercise?.id ?? null);
    setName(exercise?.name ?? "");
    setNotes(exercise?.notes ?? "");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true);
    try {
      if (await onSave({ name: name.trim(), notes: optionalText(notes) }, editingId)) {
        editExercise();
      }
    } finally {
      setBusy(false);
    }
  }

  async function remove(exercise: TrainingExerciseDefinition) {
    if (busy || !window.confirm(`Übung „${exercise.name}“ löschen?`)) return;
    setBusy(true);
    try {
      if ((await onDelete(exercise.id)) && exercise.id === editingId) editExercise();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="training-layout training-exercise-master">
      <Panel title={editingId === null ? "Neue Übung" : "Übung bearbeiten"}>
        <form className="form-grid single-column" onSubmit={(event) => void submit(event)}>
          <TextInput label="Name" maxLength={200} onChange={setName} required value={name} />
          <label>
            <span>Notiz</span>
            <textarea onChange={(event) => setNotes(event.target.value)} rows={2} value={notes} />
          </label>
          <div className="form-actions">
            {editingId !== null && (
              <button className="button secondary" disabled={busy} onClick={() => editExercise()} type="button">
                Abbrechen
              </button>
            )}
            <button className="button primary" disabled={busy || !name.trim()} type="submit">
              <Check size={16} />
              {editingId === null ? "Übung anlegen" : "Änderungen speichern"}
            </button>
          </div>
        </form>
      </Panel>
      <Panel title="Übungen">
        <div className="training-exercise-list">
          {exercises.length === 0 && <EmptyState label="Noch keine Übungen angelegt" />}
          {exercises.map((exercise) => (
            <div className="training-exercise-row" key={exercise.id}>
              <div>
                <strong>{exercise.name}</strong>
                {exercise.notes && <span>{exercise.notes}</span>}
              </div>
              <div className="row-actions">
                <button className="icon-button" disabled={busy}
                  onClick={() => editExercise(exercise)} title="Übung bearbeiten" type="button">
                  <Pencil size={16} />
                </button>
                <button className="icon-button danger" disabled={busy}
                  onClick={() => void remove(exercise)} title="Übung löschen" type="button">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function TrainingPlanningPanel({
  editingPlanId,
  exerciseDefinitions,
  exerciseForm,
  onCancelPlanEdit,
  onDeleteExercise,
  onDeletePlan,
  onDeleteSession,
  onEditPlan,
  onExerciseFormChange,
  onExerciseSubmit,
  onSaveSetCount,
  onManageExercises,
  onPlanFormChange,
  onPlanSubmit,
  planForm,
  plans,
  selectedPlanId,
  sessions,
}: {
  editingPlanId: number | null;
  exerciseDefinitions: TrainingExerciseDefinition[];
  exerciseForm: TrainingExerciseForm;
  onCancelPlanEdit: () => void;
  onDeleteExercise: (id: number) => void;
  onDeletePlan: (id: number) => void;
  onDeleteSession: (id: number) => void;
  onEditPlan: (plan: TrainingPlan) => void;
  onExerciseFormChange: (value: TrainingExerciseForm) => void;
  onExerciseSubmit: (event: FormEvent) => void;
  onSaveSetCount: (exercise: TrainingExercise, count: number) => Promise<boolean>;
  onManageExercises: () => void;
  onPlanFormChange: (value: TrainingPlanForm) => void;
  onPlanSubmit: (event: FormEvent) => void;
  planForm: TrainingPlanForm;
  plans: TrainingPlan[];
  selectedPlanId: string;
  sessions: TrainingSession[];
}) {
  const [setCountEdit, setSetCountEdit] = useState<{ exerciseId: number; value: string } | null>(null);
  const [savingSetCount, setSavingSetCount] = useState(false);
  const selectedPlan =
    plans.find((plan) => String(plan.id) === selectedPlanId) ?? null;
  const exercisePlan =
    plans.find((plan) => String(plan.id) === exerciseForm.plan_id) ??
    selectedPlan ??
    plans[0] ??
    null;
  const olderSessions = useMemo(
    () => sortTrainingSessionsNewestFirst(sessions).slice(5),
    [sessions],
  );

  async function submitSetCount(event: FormEvent, exercise: TrainingExercise, value: string) {
    event.preventDefault();
    const count = Number(value);
    if (savingSetCount || !validTrainingSetCount(count)) return;
    setSavingSetCount(true);
    try {
      if (await onSaveSetCount(exercise, count)) setSetCountEdit(null);
    } finally {
      setSavingSetCount(false);
    }
  }

  return (
    <div className="training-page training-master-page">
      <section className="training-layout training-planning-layout">
        <div className="training-column">
          <Panel title="Planung">
            <form className="form-grid training-plan-form" onSubmit={onPlanSubmit}>
              <TextInput
                label={editingPlanId === null ? "Neuer Plan" : "Planname"}
                onChange={(name) => onPlanFormChange({ ...planForm, name })}
                required
                value={planForm.name}
              />
              <div className="form-actions full-width">
                {editingPlanId !== null && (
                  <button
                    className="button secondary"
                    onClick={onCancelPlanEdit}
                    type="button"
                  >
                    Abbrechen
                  </button>
                )}
                <button className="button primary" type="submit">
                  <Check size={16} />
                  {editingPlanId === null ? "Plan speichern" : "Ändern"}
                </button>
              </div>
            </form>

            {plans.length > 0 && (
              <div className="training-subform">
                <div className="training-subhead">
                  <strong>Übung zuordnen</strong>
                  <span>{exercisePlan?.name ?? "Plan"}</span>
                </div>
                <form className="form-grid single-column training-plan-assignment-form" onSubmit={onExerciseSubmit}>
                  <label>
                    <span>Trainingsplan</span>
                    <select
                      onChange={(event) => {
                        setSetCountEdit(null);
                        onExerciseFormChange({
                          ...exerciseForm,
                          plan_id: event.target.value,
                        });
                      }}
                      value={
                        exerciseForm.plan_id ||
                        (exercisePlan ? String(exercisePlan.id) : "")
                      }
                    >
                      <option value="">Plan wählen</option>
                      {plans.map((plan) => (
                        <option key={plan.id} value={plan.id}>
                          {plan.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Übung</span>
                    <select
                      onChange={(event) => onExerciseFormChange({ ...exerciseForm, exercise_definition_id: event.target.value })}
                      required
                      value={exerciseForm.exercise_definition_id}
                    >
                      <option value="">Übung wählen</option>
                      {exerciseDefinitions.map((exercise) => (
                        <option key={exercise.id} value={exercise.id}>{exercise.name}</option>
                      ))}
                    </select>
                  </label>
                  <NumberInput
                    label="Standardsätze"
                    max={String(maxTrainingSetCount)}
                    min="1"
                    onChange={(default_set_count) => onExerciseFormChange({ ...exerciseForm, default_set_count })}
                    required
                    step="1"
                    value={exerciseForm.default_set_count}
                  />
                  <label>
                    <span>Notiz für diesen Plan</span>
                    <textarea
                      onChange={(event) =>
                        onExerciseFormChange({
                          ...exerciseForm,
                          notes: event.target.value,
                        })
                      }
                      rows={2}
                      value={exerciseForm.notes}
                    />
                  </label>
                  <div className="form-actions">
                    <button className="button primary" disabled={!exerciseForm.exercise_definition_id} type="submit">
                      <Plus size={16} />
                      Übung zuordnen
                    </button>
                    <button className="button secondary" onClick={onManageExercises} type="button">
                      Übungen verwalten
                    </button>
                  </div>
                </form>

                <div className="training-exercise-list compact">
                  {exercisePlan?.exercises.length ? (
                    exercisePlan.exercises.map((exercise) => {
                      const count = trainingSetCount(exercise);
                      const edit = setCountEdit?.exerciseId === exercise.id ? setCountEdit : null;
                      return (
                        <div className="training-exercise-row" key={exercise.id}>
                          <div>
                            <strong>{exercise.name}</strong>
                            <span>{count} {count === 1 ? "Standardsatz" : "Standardsätze"}</span>
                            {exercise.notes && <span>{exercise.notes}</span>}
                          </div>
                          <div className="row-actions">
                            <button
                              className="icon-button"
                              disabled={savingSetCount}
                              onClick={() => setSetCountEdit({ exerciseId: exercise.id, value: String(count) })}
                              title="Standardsätze bearbeiten"
                              type="button"
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              className="icon-button danger"
                              disabled={savingSetCount}
                              onClick={() => onDeleteExercise(exercise.id)}
                              title="Aus Trainingsplan entfernen"
                              type="button"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                          {edit && (
                            <form
                              className="form-grid single-column training-standard-sets-form full-width"
                              onSubmit={(event) => void submitSetCount(event, exercise, edit.value)}
                            >
                              <NumberInput
                                label="Standardsätze"
                                max={String(maxTrainingSetCount)}
                                min="1"
                                onChange={(value) => setSetCountEdit({ ...edit, value })}
                                required
                                step="1"
                                value={edit.value}
                              />
                              <div className="form-actions">
                                <button className="button secondary" disabled={savingSetCount} onClick={() => setSetCountEdit(null)} type="button">
                                  Abbrechen
                                </button>
                                <button className="button primary" disabled={savingSetCount} type="submit">
                                  Speichern
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <EmptyState label="Noch keine Übungen zugeordnet" />
                  )}
                </div>
              </div>
            )}
          </Panel>
        </div>

        <div className="training-column">
          <Panel title="Trainingspläne">
            <div className="training-plan-list">
              {plans.length === 0 ? (
                <EmptyState label="Noch keine Trainingspläne" />
              ) : (
                plans.map((plan) => (
                  <article className="training-plan-item" key={plan.id}>
                    <div>
                      <strong>{plan.name}</strong>
                      <span>{plan.exercises.length} {plan.exercises.length === 1 ? "Übung" : "Übungen"}</span>
                    </div>
                    <div className="row-actions">
                      <button
                        className="icon-button"
                        onClick={() => {
                          if (exercisePlan?.id !== plan.id) setSetCountEdit(null);
                          onEditPlan(plan);
                        }}
                        title="Bearbeiten"
                        type="button"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        className="icon-button danger"
                        onClick={() => onDeletePlan(plan.id)}
                        title="Loeschen"
                        type="button"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
          </Panel>
        </div>

        <div className="training-column training-planning-results">
          <Panel title="Letzte Ergebnisse pro Übung">
            <TrainingExerciseHistoryMatrix plans={plans} sessions={sessions} />
          </Panel>
        </div>

        <div className="training-column training-planning-history">
          <Panel title="Weitere Einheiten">
            <TrainingSessionTable
              emptyLabel="Keine weiteren Trainingseinheiten"
              label="Weitere Einheiten"
              onDeleteSession={onDeleteSession}
              sessions={olderSessions}
            />
          </Panel>
        </div>
      </section>
    </div>
  );
}

function TrainingPage({
  editorRef,
  exerciseDefinitions,
  onDeleteSession,
  onSessionFormChange,
  onSessionSubmit,
  plans,
  sessionForm,
  sessions,
  userId,
}: {
  editorRef: RefObject<HTMLElement>;
  exerciseDefinitions: TrainingExerciseDefinition[];
  onDeleteSession: (id: number) => void;
  onSessionFormChange: (value: TrainingSessionForm) => void;
  onSessionSubmit: (event: FormEvent) => void;
  plans: TrainingPlan[];
  sessionForm: TrainingSessionForm;
  sessions: TrainingSession[];
  userId: number;
}) {
  const [openTrainingSetNotes, setOpenTrainingSetNotes] = useState<Set<string>>(
    () => new Set(),
  );
  const sortedSessions = useMemo(() => sortTrainingSessionsNewestFirst(sessions), [sessions]);
  const selectedPlan =
    plans.find((plan) => String(plan.id) === sessionForm.plan_id) ?? null;
  const previousSetResults = useMemo(() => {
    const results = new Map<string, PreviousTrainingSetResult>();
    if (!selectedPlan) {
      return results;
    }

    const parsedCutoffTime = sessionForm.date
      ? new Date(`${sessionForm.date}T23:59:59`).getTime()
      : Number.POSITIVE_INFINITY;
    const cutoffTime = Number.isFinite(parsedCutoffTime)
      ? parsedCutoffTime
      : Number.POSITIVE_INFINITY;
    for (const session of sortedSessions) {
      const trainedAt = new Date(session.trained_at).getTime();
      if (session.plan_id !== selectedPlan.id || trainedAt > cutoffTime) {
        continue;
      }

      for (const set of [...session.sets].sort(
        (first, second) => first.set_index - second.set_index || first.id - second.id,
      )) {
        const key = previousTrainingSetKey(set.exercise_id, set.set_index, trainingAlternativeExercise(set));
        if (!results.has(key)) {
          results.set(key, {
            date: getLocalDate(new Date(session.trained_at)),
            reps: set.reps,
            weightKg: set.weight_kg,
          });
        }
      }
    }

    return results;
  }, [selectedPlan, sessionForm.date, sortedSessions]);
  const latestSession = sortedSessions[0] ?? null;

  function changeSessionPlan(planId: string) {
    const plan = plans.find((item) => String(item.id) === planId) ?? null;
    onSessionFormChange({
      ...createTrainingSessionFormForPlan(plan),
      date: sessionForm.date,
    });
  }

  function updateSessionSet(index: number, patch: Partial<TrainingSetForm>) {
    onSessionFormChange({
      ...sessionForm,
      sets: sessionForm.sets.map((set, setIndex) =>
        setIndex === index ? { ...set, ...patch } : set,
      ),
    });
  }

  function setExerciseAlternative(exerciseId: number, value?: number | null) {
    const alternatives = { ...sessionForm.alternative_exercises };
    if (value === undefined) {
      delete alternatives[String(exerciseId)];
    } else {
      alternatives[String(exerciseId)] = value;
    }
    onSessionFormChange({ ...sessionForm, alternative_exercises: alternatives });
  }

  function addSetForExercise(exercise: TrainingExercise) {
    const setCount = sessionForm.sets.filter(
      (set) => Number(set.exercise_id) === exercise.id,
    ).length;
    onSessionFormChange({
      ...sessionForm,
      sets: [
        ...sessionForm.sets,
        {
          exercise_id: String(exercise.id),
          set_index: String(setCount + 1),
          weight_kg: 0,
          reps: "",
          notes: "",
        },
      ],
    });
  }

  function removeSessionSet(index: number) {
    onSessionFormChange({
      ...sessionForm,
      sets: sessionForm.sets.filter((_, setIndex) => setIndex !== index),
    });
  }

  function toggleTrainingSetNote(noteKey: string, hasNote: boolean) {
    setOpenTrainingSetNotes((currentKeys) => {
      const nextKeys = new Set(currentKeys);
      if (nextKeys.has(noteKey) && !hasNote) {
        nextKeys.delete(noteKey);
      } else {
        nextKeys.add(noteKey);
      }
      return nextKeys;
    });
  }

  return (
    <div className="training-page">
      <section className="section training-hero">
        <div className="training-hero-copy">
          <span className="training-hero-icon">
            <Dumbbell size={24} />
          </span>
          <div>
            <p className="eyebrow">Training</p>
            <h2>Trainingslog</h2>
            <span>
              {latestSession
                ? `${latestSession.plan.name} - ${formatDate(getLocalDate(new Date(latestSession.trained_at)))}`
                : "Noch keine Einheit gespeichert"}
            </span>
          </div>
        </div>
      </section>

      <section className="training-layout training-log-layout" ref={editorRef}>
        <div className="training-column wide">
          <Panel className="training-session-panel" title="Trainingseinheit erfassen">
            {sessionForm.calendar_event_id && <div className="training-calendar-link" role="status">
              <CalendarDays size={18} />
              <span>Mit Kalendertermin am {formatDate(getLocalDate(new Date(sessionForm.calendar_occurrence_start_at!)))} verknüpft. Nach dem Speichern wird er als absolviert angezeigt.</span>
              <button className="button secondary" onClick={() => onSessionFormChange({ ...sessionForm, calendar_event_id: null, calendar_occurrence_start_at: null })} type="button">Verknüpfung lösen</button>
            </div>}
            <form className="form-grid training-session-form" onSubmit={onSessionSubmit}>
              <label>
                <span>Trainingsplan</span>
                <select
                  onChange={(event) => changeSessionPlan(event.target.value)}
                  required
                  value={sessionForm.plan_id}
                >
                  <option value="">Plan wählen</option>
                  {plans.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.name}
                    </option>
                  ))}
                </select>
              </label>
              <DateInput
                label="Datum"
                onChange={(date) => onSessionFormChange({ ...sessionForm, date })}
                required
                value={sessionForm.date}
              />

              <div className="training-set-editor full-width">
                {selectedPlan === null ? (
                  <EmptyState label="Bitte zuerst einen Trainingsplan wählen" />
                ) : selectedPlan.exercises.length === 0 ? (
                  <EmptyState label="Dieser Plan hat noch keine Übungen" />
                ) : (
                  selectedPlan.exercises.map((exercise) => {
                    const choice = sessionForm.alternative_exercises?.[String(exercise.id)];
                    const editingAlternative = choice !== undefined;
                    const alternative = resolveTrainingAlternative(choice, exerciseDefinitions, exercise);
                    const alternatives = exerciseDefinitions.filter((definition) => isTrainingAlternative(definition, exercise));
                    const alternativeName = alternative?.name;
                    const notes = exercise.notes ?? exercise.exercise_definition?.notes;
                    const rows = sessionForm.sets
                      .map((set, index) => ({ set, index }))
                      .filter(({ set }) => Number(set.exercise_id) === exercise.id);
                    return (
                      <article className="training-set-group" key={exercise.id}>
                        <div className="training-set-head">
                          <div className={`training-set-title${alternativeName ? " substituted" : ""}`}>
                            <strong>{alternativeName ?? exercise.name}</strong>
                            {alternativeName && <span>statt {exercise.name}</span>}
                            {!alternativeName && notes && <span>{notes}</span>}
                          </div>
                          <div className="training-set-actions">
                            <button
                              className="button secondary training-substitute-button"
                              disabled={!editingAlternative && alternatives.length === 0}
                              onClick={() => setExerciseAlternative(exercise.id, editingAlternative ? undefined : null)}
                              title={editingAlternative ? "Planübung übernehmen" :
                                alternatives.length === 0 ? "Weitere Übung in den Stammdaten anlegen" : "Übung tauschen"}
                              type="button"
                            >
                              {editingAlternative ? <RotateCcw size={15} /> : <ArrowLeftRight size={15} />}
                              {editingAlternative ? "Planübung" : "Tauschen"}
                            </button>
                            <button
                              className="icon-button"
                              onClick={() => addSetForExercise(exercise)}
                              title="Satz hinzufuegen"
                              type="button"
                            >
                              <Plus size={16} />
                            </button>
                          </div>
                        </div>
                        {editingAlternative && (
                          <label>
                            <span>Alternative Übung</span>
                            <select
                              required
                              onChange={(event) => setExerciseAlternative(exercise.id, Number(event.target.value) || null)}
                              title="Gilt für alle Sätze dieser Übung in dieser Einheit"
                              value={alternative?.id ?? ""}
                            >
                              <option value="">
                                {alternatives.length ? "Übung aus den Stammdaten wählen" : "Keine weitere Übung in den Stammdaten"}
                              </option>
                              {alternatives.map((definition) => (
                                <option key={definition.id} value={definition.id}>{definition.name}</option>
                              ))}
                            </select>
                            {!alternative && choice ? (
                              <small>
                                {typeof choice === "string"
                                  ? `Wähle für den bisherigen Entwurf „${choice}“ eine Übung aus den Stammdaten.`
                                  : "Die bisher gewählte Übung ist nicht mehr verfügbar."}
                              </small>
                            ) : null}
                          </label>
                        )}
                        {rows.length === 0 ? (
                          <button
                            className="button secondary"
                            onClick={() => addSetForExercise(exercise)}
                            type="button"
                          >
                            <Plus size={16} />
                            Satz erfassen
                          </button>
                        ) : (
                          rows.map(({ set, index }) => {
                            const noteKey = `${sessionForm.plan_id}-${exercise.id}-${index}`;
                            const hasNote = set.notes.trim() !== "";
                            const noteOpen =
                              hasNote || openTrainingSetNotes.has(noteKey);
                            const previousSet = previousSetResults.get(
                              previousTrainingSetKey(
                                exercise.id,
                                Math.trunc(toNumber(set.set_index, index + 1)),
                                alternative ? { definitionId: alternative.id, name: alternative.name } : null,
                              ),
                            );
                            const previousDate = previousSet
                              ? formatDate(previousSet.date)
                              : "";

                            return (
                              <div
                                className={`training-set-row ${
                                  noteOpen ? "has-note" : ""
                                }`}
                                key={`${exercise.id}-${index}`}
                              >
                                <div className="training-set-main-row">
                                  <span>Satz {set.set_index}</span>
                                  <div
                                    className={`training-set-field ${
                                      previousSet ? "has-previous" : ""
                                    }`}
                                  >
                                    <DecimalNumberInput
                                      label="kg"
                                      min={0}
                                      onChange={(weight_kg) =>
                                        updateSessionSet(index, { weight_kg })
                                      }
                                      step={0.1}
                                      value={set.weight_kg}
                                    />
                                    {previousSet && (
                                      <span
                                        className="training-set-previous"
                                        title={`Alter Wert vom ${previousDate}`}
                                      >
                                        {formatNumber(previousSet.weightKg)} kg
                                      </span>
                                    )}
                                  </div>
                                  <div
                                    className={`training-set-field ${
                                      previousSet ? "has-previous" : ""
                                    }`}
                                  >
                                    <NumberInput
                                      label="Wdh."
                                      min="1"
                                      onChange={(reps) =>
                                        updateSessionSet(index, { reps })
                                      }
                                      value={set.reps}
                                    />
                                    {previousSet && (
                                      <span
                                        className="training-set-previous"
                                        title={`Alter Wert vom ${previousDate}`}
                                      >
                                        {previousSet.reps}
                                      </span>
                                    )}
                                  </div>
                                  <button
                                    className={`icon-button training-note-toggle ${
                                      noteOpen ? "active" : ""
                                    }`}
                                    onClick={() =>
                                      toggleTrainingSetNote(noteKey, hasNote)
                                    }
                                    title={
                                      noteOpen
                                        ? "Notiz bearbeiten"
                                        : "Notiz hinzufuegen"
                                    }
                                    type="button"
                                  >
                                    <Pencil size={15} />
                                  </button>
                                  <button
                                    className="icon-button danger"
                                    onClick={() => removeSessionSet(index)}
                                    title="Satz entfernen"
                                    type="button"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                </div>
                                {noteOpen && (
                                  <label className="training-set-note">
                                    <span>Notiz</span>
                                    <input
                                      onChange={(event) =>
                                        updateSessionSet(index, {
                                          notes: event.target.value,
                                        })
                                      }
                                      value={set.notes}
                                    />
                                  </label>
                                )}
                              </div>
                            );
                          })
                        )}
                      </article>
                    );
                  })
                )}
              </div>

              <div className="form-actions full-width">
                <button
                  className="button primary"
                  disabled={selectedPlan === null || selectedPlan.exercises.length === 0}
                  type="submit"
                >
                  <Check size={16} />
                  Einheit speichern
                </button>
              </div>
            </form>
          </Panel>

          <section aria-label="Auswertungen" className="training-evaluations">
            <TrainingHistoryPanel key={userId} onDeleteSession={onDeleteSession} plans={plans} sessions={sortedSessions} />
            <details className="panel training-exercise-analysis">
              <summary><h2>Übungsauswertung</h2></summary>
              <TrainingExerciseHistoryMatrix plans={plans} sessions={sortedSessions} />
            </details>
          </section>
        </div>

      </section>
    </div>
  );
}

function WeightPage({
  editingEntryId,
  entries,
  form,
  onCancelEdit,
  onDelete,
  onEdit,
  onFormChange,
  onSubmit,
}: {
  editingEntryId: number | null;
  entries: WeightEntry[];
  form: WeightForm;
  onCancelEdit: () => void;
  onDelete: (id: number) => void;
  onEdit: (entry: WeightEntry) => void;
  onFormChange: (value: WeightForm) => void;
  onSubmit: (event: FormEvent) => void;
}) {
  const sortedEntries = useMemo(
    () =>
      [...entries].sort(
        (first, second) =>
          new Date(second.measured_at).getTime() -
            new Date(first.measured_at).getTime() ||
          second.id - first.id,
      ),
    [entries],
  );
  const latestEntry = sortedEntries[0] ?? null;
  const previousEntry = sortedEntries[1] ?? null;
  const oldestEntry = sortedEntries[sortedEntries.length - 1] ?? null;
  const recentEntries = [...sortedEntries].reverse().slice(-14);
  const weights = recentEntries.map((entry) => entry.weight_kg);
  const minWeight = weights.length > 0 ? Math.min(...weights) : 0;
  const maxWeight = weights.length > 0 ? Math.max(...weights) : 0;
  const latestChange =
    latestEntry && previousEntry ? latestEntry.weight_kg - previousEntry.weight_kg : 0;
  const totalChange =
    latestEntry && oldestEntry ? latestEntry.weight_kg - oldestEntry.weight_kg : 0;

  function chartHeight(entry: WeightEntry) {
    if (maxWeight <= minWeight) {
      return "50%";
    }
    return `${24 + ((entry.weight_kg - minWeight) / (maxWeight - minWeight)) * 76}%`;
  }

  return (
    <div className="weight-page">
      <section className="section weight-hero-section">
        <div className="weight-hero">
          <div>
            <p className="eyebrow">Waage</p>
            <h2>{latestEntry ? `${formatNumber(latestEntry.weight_kg, 1)} kg` : "Kein Wert"}</h2>
            <span>
              {latestEntry
                ? formatDate(getLocalDate(new Date(latestEntry.measured_at)))
                : "Noch kein Eintrag"}
            </span>
          </div>
          <Scale size={42} />
        </div>
        <div className="weight-summary-grid">
          <article>
            <span>Letzte Aenderung</span>
            <strong>{formatSignedWeight(latestChange)}</strong>
          </article>
          <article>
            <span>Gesamttrend</span>
            <strong>{formatSignedWeight(totalChange)}</strong>
          </article>
          <article>
            <span>Messungen</span>
            <strong>{entries.length}</strong>
          </article>
        </div>
      </section>

      <section className="section weight-workspace">
        <Panel title={editingEntryId === null ? "Gewicht eintragen" : "Gewicht bearbeiten"}>
          <form className="form-grid weight-form" onSubmit={onSubmit}>
            <DateInput
              label="Datum"
              onChange={(date) => onFormChange({ ...form, date })}
              required
              value={form.date}
            />
            <FractionNumberInput
              label="Gewicht (kg)"
              onChange={(weight_kg) => onFormChange({ ...form, weight_kg })}
              required
              value={form.weight_kg}
            />
            <label className="full-width">
              <span>Notiz</span>
              <textarea
                onChange={(event) =>
                  onFormChange({ ...form, notes: event.target.value })
                }
                rows={3}
                value={form.notes}
              />
            </label>
            <div className="form-actions">
              {editingEntryId !== null && (
                <button
                  className="button secondary"
                  onClick={onCancelEdit}
                  type="button"
                >
                  Abbrechen
                </button>
              )}
              <button className="button primary" type="submit">
                <Check size={16} />
                Speichern
              </button>
            </div>
          </form>
        </Panel>

        <Panel title="Verlauf">
          {recentEntries.length > 0 && (
            <div className="weight-chart" aria-label="Gewichtsverlauf">
              {recentEntries.map((entry) => (
                <div className="weight-chart-bar" key={entry.id}>
                  <i style={{ height: chartHeight(entry) }} />
                  <span>{formatNumber(entry.weight_kg, 1)}</span>
                </div>
              ))}
            </div>
          )}
          <div className="weight-entry-list">
            {sortedEntries.length === 0 ? (
              <EmptyState label="Keine Gewichtseintraege" />
            ) : (
              sortedEntries.slice(0, 30).map((entry) => (
                <article className="weight-entry-row" key={entry.id}>
                  <div>
                    <strong>{formatNumber(entry.weight_kg, 1)} kg</strong>
                    <span>{formatDate(getLocalDate(new Date(entry.measured_at)))}</span>
                    {entry.notes && <p>{entry.notes}</p>}
                  </div>
                  <div className="row-actions">
                    <button
                      className="icon-button"
                      onClick={() => onEdit(entry)}
                      title="Bearbeiten"
                      type="button"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      className="icon-button danger"
                      onClick={() => onDelete(entry.id)}
                      title="Loeschen"
                      type="button"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        </Panel>
      </section>
    </div>
  );
}

type CalendarDeletionScope = "all" | "future";

function CalendarSeriesDeleteDialog({ title, error, onCancel, onConfirm }: {
  title: string;
  error: string | null;
  onCancel: () => void;
  onConfirm: (scope: CalendarDeletionScope) => Promise<boolean>;
}) {
  const headingId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  async function confirm(scope: CalendarDeletionScope) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setFailed(false);
    try {
      if (await onConfirm(scope)) onCancel();
      else setFailed(true);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <dialog
      aria-describedby={descriptionId}
      aria-labelledby={headingId}
      aria-modal="true"
      className="modal-panel calendar-series-delete-dialog"
      onCancel={(event) => {
        event.preventDefault();
        if (!inFlight.current) onCancel();
      }}
      ref={dialogRef}
      role="alertdialog"
    >
      <h2 id={headingId}>Serie löschen?</h2>
      <p id={descriptionId}>Welche Termine der Serie <strong>{title}</strong> möchtest du löschen?</p>
      {failed && error && <p className="notice error" role="alert">{error}</p>}
      <div className="form-actions">
        <button className="button secondary" disabled={busy} onClick={onCancel} type="button">Abbrechen</button>
        <button className="button secondary" disabled={busy} onClick={() => void confirm("future")} type="button">
          Nur zukünftige Termine löschen
        </button>
        <button className="button danger" disabled={busy} onClick={() => void confirm("all")} type="button">
          Ganze Serie löschen
        </button>
      </div>
    </dialog>
  );
}

function CalendarPage({
  userId,
  timezone,
  onTimezoneChange,
  onImported,
  icsError,
  deletionError,
  icsSources,
  trainingPlans,
  trainingSessions,
  trainingScheduleBusy,
  onStartTraining,
  onShiftTraining,
  onUndoTrainingShift,
  events,
  groups,
  groupForm,
  hiddenGroupIds,
  initialOccurrenceKey,
  editingGroupId,
  editingEventId,
  form,
  onCancelEdit,
  onCancelGroupEdit,
  onDateChange,
  onDeleteGroup,
  onDeleteOccurrence,
  onDeleteSeries,
  onEdit,
  onEditGroup,
  onFormChange,
  onGroupFormChange,
  onGroupSubmit,
  onSubmit,
  onToggleGroup,
  onToggleTask,
  onViewChange,
  selectedDate,
  view,
}: {
  userId: number;
  timezone: string;
  onTimezoneChange: (value: string) => void;
  onImported: () => Promise<void>;
  icsError: string;
  deletionError: string | null;
  icsSources: CalendarEvent[];
  trainingPlans: TrainingPlan[];
  trainingSessions: TrainingSession[];
  trainingScheduleBusy: boolean;
  onStartTraining: (occurrence: CalendarOccurrence) => void;
  onShiftTraining: (occurrence: CalendarOccurrence, direction: TrainingShiftDirection) => void;
  onUndoTrainingShift: (eventId: number, shiftId: number) => void;
  events: CalendarEvent[];
  groups: CalendarGroup[];
  groupForm: CalendarGroupForm;
  hiddenGroupIds: number[];
  initialOccurrenceKey: string | null;
  editingGroupId: number | null;
  editingEventId: number | null;
  form: CalendarForm;
  onCancelEdit: () => void;
  onCancelGroupEdit: () => void;
  onDateChange: (value: string) => void;
  onDeleteGroup: (id: number) => void;
  onDeleteOccurrence: (occurrence: CalendarOccurrence) => void;
  onDeleteSeries: (event: CalendarEvent, scope: CalendarDeletionScope) => Promise<boolean>;
  onEdit: (event: CalendarEvent) => void;
  onEditGroup: (group: CalendarGroup) => void;
  onFormChange: (value: CalendarForm) => void;
  onGroupFormChange: (value: CalendarGroupForm) => void;
  onGroupSubmit: (event: FormEvent) => void;
  onSubmit: (event: FormEvent) => Promise<boolean>;
  onToggleGroup: (id: number) => void;
  onToggleTask: (event: CalendarEvent) => void;
  selectedDate: string;
  onViewChange: (value: CalendarView) => void;
  view: CalendarView;
}) {
  const [timeSelection, setTimeSelection] =
    useState<CalendarTimeSelection | null>(null);
  const [dateSelection, setDateSelection] =
    useState<CalendarDateSelection | null>(null);
  const suppressMonthDateClickRef = useRef(false);
  const suppressMonthDateClickTimeoutRef = useRef<number | null>(null);
  const dateSelectionHoldTimerRef = useRef<number | null>(null);
  const dateSelectionPointerRef =
    useRef<CalendarDateSelectionPointer | null>(null);
  const calendarSwipeTouchRef = useRef<CalendarSwipeTouch | null>(null);
  const suppressTimeSelectionFinishRef = useRef(false);
  const entrySubmitInFlight = useRef(false);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const createMenuRef = useCloseOnOutsideClick<HTMLDivElement>(
    createMenuOpen,
    () => setCreateMenuOpen(false),
  );
  const [createPanel, setCreatePanel] = useState<"event" | "group" | "occurrence" | null>(
    initialOccurrenceKey ? "occurrence" : form.recurrence_frequency === "cycle" ? "event" : null,
  );
  const [selectedOccurrenceKey, setSelectedOccurrenceKey] = useState(initialOccurrenceKey);
  const [calendarGroupsOpen, setCalendarGroupsOpen] = useState(false);
  const [seriesToDelete, setSeriesToDelete] = useState<CalendarEvent | null>(null);

  function requestCalendarDeletion(event: CalendarEvent) {
    if (isCalendarSeries(event)) setSeriesToDelete(event);
    else void onDeleteSeries(event, "all");
  }

  useEffect(() => {
    if (editingEventId !== null) {
      setCreatePanel("event");
    }
  }, [editingEventId]);

  useEffect(() => {
    if (editingGroupId !== null) {
      setCreatePanel("group");
    }
  }, [editingGroupId]);

  useEffect(
    () => () => {
      if (dateSelectionHoldTimerRef.current !== null) {
        window.clearTimeout(dateSelectionHoldTimerRef.current);
      }
      if (suppressMonthDateClickTimeoutRef.current !== null) {
        window.clearTimeout(suppressMonthDateClickTimeoutRef.current);
      }
    },
    [],
  );

  const gridDates = getVisibleCalendarDates(view, selectedDate);
  const gridStart = gridDates[0];
  const gridEnd = dateAtEndOfDay(getLocalDate(gridDates[gridDates.length - 1]));
  const overviewHiddenGroupIds = new Set(
    groups
      .filter((group) => group.hide_from_dashboard_and_month)
      .map((group) => group.id),
  );
  const allOccurrences = getCalendarOccurrences(events, gridStart, gridEnd, groups);
  const occurrences = allOccurrences.filter(
    ({ event }) =>
      (!event.group_id || !hiddenGroupIds.includes(event.group_id)) &&
      (view !== "month" ||
        !event.group_id ||
        !overviewHiddenGroupIds.has(event.group_id)),
  );
  const occurrencesByDate = new Map<string, CalendarOccurrence[]>();
  for (const occurrence of occurrences) {
    const current = occurrencesByDate.get(occurrence.date) ?? [];
    current.push(occurrence);
    occurrencesByDate.set(occurrence.date, current);
  }
  const timeGridRowOffset = 3;
  const selectedOccurrences = occurrencesByDate.get(selectedDate) ?? [];
  const selectedOccurrence = allOccurrences.find(({ key, date }) => key === selectedOccurrenceKey && date === selectedDate);
  const selectedOccurrenceIsSeries = selectedOccurrence && isCalendarSeries(selectedOccurrence.event);
  const occurrenceEditLabel = selectedOccurrenceIsSeries ? "Serie bearbeiten" : "Eintrag bearbeiten";
  const occurrenceDeleteLabel = selectedOccurrenceIsSeries ? "Serie löschen" : "Eintrag löschen";
  const editingEvent = events.find((entry) => entry.id === editingEventId);
  const selectedMonth = dateFromLocalValue(selectedDate).getMonth();
  const miniMonthDates = monthGridDates(selectedDate);
  const today = getLocalDate();
  const groupById = new Map(groups.map((group) => [group.id, group]));
  const toolbarTitle = formatCalendarViewTitle(view, selectedDate);

  function toggleSuppressedGroup(groupId: number) {
    const selected = groupForm.suppresses_group_ids.includes(groupId);
    onGroupFormChange({
      ...groupForm,
      suppresses_group_ids: selected
        ? groupForm.suppresses_group_ids.filter((id) => id !== groupId)
        : [...groupForm.suppresses_group_ids, groupId],
    });
  }

  function suppressedGroupNames(group: CalendarGroup) {
    return (group.suppresses_group_ids ?? [])
      .map((groupId) => groupById.get(groupId)?.name)
      .filter(Boolean)
      .join(", ");
  }

  function openEventCreatePanel() {
    if (editingEventId !== null) {
      onCancelEdit();
    }
    onFormChange({
      ...createCalendarForm(selectedDate),
      entry_type: "event",
    });
    setCreatePanel("event");
    setCreateMenuOpen(false);
  }

  function openGroupCreatePanel() {
    if (editingGroupId !== null) {
      onCancelGroupEdit();
    }
    onGroupFormChange(initialCalendarGroupForm);
    setCreatePanel("group");
    setCreateMenuOpen(false);
  }

  function openTrainingCreatePanel() {
    onCancelEdit();
    const plan = trainingPlans[0];
    onFormChange({
      ...createCalendarForm(selectedDate),
      title: plan?.name ?? "Training",
      training_plan_ids: plan ? [String(plan.id)] : [],
      recurrence_frequency: "cycle",
      start_time: "18:00",
      end_time: "19:00",
    });
    setCreatePanel("event");
    setCreateMenuOpen(false);
  }

  function closeCreatePanel() {
    if (createPanel === "event") {
      onCancelEdit();
    }
    if (createPanel === "group") {
      onCancelGroupEdit();
    }
    setCreatePanel(null);
    setCreateMenuOpen(false);
  }

  function occurrenceColor(occurrence: CalendarOccurrence) {
    return occurrence.event.group_id
      ? groupById.get(occurrence.event.group_id)?.color
      : undefined;
  }

  function selectOccurrence(occurrence: CalendarOccurrence) {
    onDateChange(occurrence.date);
    if (createPanel === "event" && editingEventId === null) return;
    if (occurrence.trainingPlanId || isCalendarSeries(occurrence.event)) {
      if (editingEventId !== null) onCancelEdit();
      setSelectedOccurrenceKey(occurrence.key);
      setCreatePanel("occurrence");
    } else if (!occurrence.event.is_ics) {
      onEdit(occurrence.event);
    }
  }

  function getSuppressingGroup(occurrence: CalendarOccurrence) {
    const targetGroupId = occurrence.event.group_id;
    if (targetGroupId == null) return undefined;
    return groups.find((group) => group.id !== targetGroupId && group.suppresses_group_ids?.includes(targetGroupId));
  }

  function openSuppressionDraft(occurrence: CalendarOccurrence) {
    const group = getSuppressingGroup(occurrence);
    if (!group) return;
    const draft = createCalendarForm(occurrence.date);
    if (!occurrence.allDay) {
      draft.start_time = formatTimeInput(occurrence.startAt);
      draft.end_time = occurrence.endAt ? formatTimeInput(occurrence.endAt) : "";
    }
    onCancelEdit();
    onFormChange({ ...draft, all_day: occurrence.allDay, group_id: String(group.id) });
    setCreateMenuOpen(false);
    setCreatePanel("event");
  }

  async function submitEntryForm(event: FormEvent) {
    event.preventDefault();
    if (entrySubmitInFlight.current) return;
    entrySubmitInFlight.current = true;
    try {
      if (await onSubmit(event)) closeCreatePanel();
    } finally {
      entrySubmitInFlight.current = false;
    }
  }

  function renderTrainingOccurrenceDeleteButton(occurrence: CalendarOccurrence, iconOnly = false) {
    const loggedSeriesOccurrence = isCalendarSeries(occurrence.event) &&
      isTrainingOccurrenceCompleted(occurrence, trainingSessions);
    const label = "Nur diesen Termin löschen";
    return (
      <button
        aria-label={label}
        className={iconOnly ? "icon-button danger" : "button danger"}
        disabled={loggedSeriesOccurrence || trainingScheduleBusy}
        onClick={() => onDeleteOccurrence(occurrence)}
        title={loggedSeriesOccurrence ? "Dieser Termin ist mit einem protokollierten Training verknüpft" : label}
        type="button"
      >
        <X size={16} />
        {!iconOnly && label}
      </button>
    );
  }

  function renderOccurrenceChip(occurrence: CalendarOccurrence) {
    return (
      <span
        className={`calendar-chip ${occurrence.event.entry_type} ${
          occurrence.event.is_completed || isTrainingOccurrenceCompleted(occurrence, trainingSessions) ? "completed" : ""
        }`}
        key={occurrence.key}
        style={{ borderLeftColor: occurrenceColor(occurrence) }}
      >
        {isTrainingOccurrenceCompleted(occurrence, trainingSessions) ? "✓ " : ""}{formatOccurrenceTitle(occurrence)}
      </span>
    );
  }

  function renderCalendarGroupRows() {
    if (groups.length === 0) {
      return <EmptyState label="Keine Gruppen" />;
    }

    return groups.map((group) => {
      const hidden = hiddenGroupIds.includes(group.id);
      return (
        <div className={`calendar-group-row ${hidden ? "hidden" : ""}`} key={group.id}>
          <button
            className="icon-button"
            onClick={() => onToggleGroup(group.id)}
            title={hidden ? "Gruppe einblenden" : "Gruppe ausblenden"}
            type="button"
          >
            {hidden ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
          <span className="group-swatch" style={{ background: group.color }} />
          <div className="calendar-group-info">
            <strong>{group.name}</strong>
            {suppressedGroupNames(group) && (
              <small>Verdrängt {suppressedGroupNames(group)}</small>
            )}
            {group.hide_from_dashboard_and_month && (
              <small>Dashboard/Monat ausgeblendet</small>
            )}
          </div>
          <button
            className="icon-button"
            onClick={() => {
              setCalendarGroupsOpen(false);
              onEditGroup(group);
            }}
            title="Gruppe bearbeiten"
            type="button"
          >
            <Pencil size={16} />
          </button>
          <button
            className="icon-button danger"
            onClick={() => onDeleteGroup(group.id)}
            title="Gruppe loeschen"
            type="button"
          >
            <Trash2 size={16} />
          </button>
        </div>
      );
    });
  }

  function startTimeSelection(dayIndex: number, slot: number) {
    setTimeSelection({ dayIndex, startSlot: slot, endSlot: slot });
  }

  function extendTimeSelection(dayIndex: number, slot: number) {
    setTimeSelection((current) =>
      current && current.dayIndex === dayIndex
        ? { ...current, endSlot: slot }
        : current,
    );
  }

  function finishTimeSelection() {
    if (!timeSelection) {
      return;
    }

    const date = getLocalDate(gridDates[timeSelection.dayIndex]);
    const startSlot = Math.min(timeSelection.startSlot, timeSelection.endSlot);
    const endSlot = Math.min(
      Math.max(timeSelection.startSlot, timeSelection.endSlot) + 1,
      48,
    );
    const draft = createPanel === "event" && editingEventId === null
      ? form
      : createCalendarForm(date);
    if (editingEventId !== null) onCancelEdit();
    onDateChange(date);
    onFormChange({
      ...draft,
      date,
      end_date: date,
      start_time: timeSlotLabel(startSlot),
      end_time: timeSlotEndLabel(endSlot),
      all_day: false,
    });
    setCreatePanel("event");
    setCreateMenuOpen(false);
    setTimeSelection(null);
  }

  function isTimeSlotSelected(dayIndex: number, slot: number) {
    if (!timeSelection || timeSelection.dayIndex !== dayIndex) {
      return false;
    }
    const start = Math.min(timeSelection.startSlot, timeSelection.endSlot);
    const end = Math.max(timeSelection.startSlot, timeSelection.endSlot);
    return slot >= start && slot <= end;
  }

  function startDateSelection(dayIndex: number) {
    setDateSelection({ startIndex: dayIndex, endIndex: dayIndex });
  }

  function clearDateSelectionHoldTimer() {
    if (dateSelectionHoldTimerRef.current !== null) {
      window.clearTimeout(dateSelectionHoldTimerRef.current);
      dateSelectionHoldTimerRef.current = null;
    }
  }

  function cancelDateSelection() {
    clearDateSelectionHoldTimer();
    dateSelectionPointerRef.current = null;
    setDateSelection(null);
  }

  function cancelCalendarSwipe() {
    calendarSwipeTouchRef.current = null;
  }

  function suppressNextMonthDateClick() {
    if (suppressMonthDateClickTimeoutRef.current !== null) {
      window.clearTimeout(suppressMonthDateClickTimeoutRef.current);
    }

    suppressMonthDateClickRef.current = true;
    suppressMonthDateClickTimeoutRef.current = window.setTimeout(() => {
      suppressMonthDateClickRef.current = false;
      suppressMonthDateClickTimeoutRef.current = null;
    }, 450);
  }

  function clearMonthDateClickSuppression() {
    if (suppressMonthDateClickTimeoutRef.current !== null) {
      window.clearTimeout(suppressMonthDateClickTimeoutRef.current);
      suppressMonthDateClickTimeoutRef.current = null;
    }
    suppressMonthDateClickRef.current = false;
  }

  function extendDateSelection(dayIndex: number) {
    setDateSelection((current) =>
      current ? { ...current, endIndex: dayIndex } : current,
    );
  }

  function dayIndexFromPointerPosition(
    event: ReactPointerEvent<HTMLElement>,
  ) {
    const target = document.elementFromPoint(event.clientX, event.clientY);
    const dayElement = target?.closest("[data-calendar-day-index]");
    if (!(dayElement instanceof HTMLElement)) {
      return null;
    }
    const dayIndex = Number(dayElement.dataset.calendarDayIndex);
    return Number.isInteger(dayIndex) ? dayIndex : null;
  }

  function handleDateSelectionPointerDown(
    dayIndex: number,
    event: ReactPointerEvent<HTMLButtonElement>,
  ) {
    if (event.button !== 0) {
      return;
    }

    clearDateSelectionHoldTimer();
    const selectionPointer: CalendarDateSelectionPointer = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      startIndex: dayIndex,
      startX: event.clientX,
      startY: event.clientY,
      active: false,
    };
    dateSelectionPointerRef.current = selectionPointer;

    if (event.pointerType === "mouse") {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      selectionPointer.active = true;
      startDateSelection(dayIndex);
      return;
    }

    const target = event.currentTarget;
    dateSelectionHoldTimerRef.current = window.setTimeout(() => {
      const current = dateSelectionPointerRef.current;
      if (!current || current.pointerId !== event.pointerId) {
        return;
      }
      current.active = true;
      target.setPointerCapture(event.pointerId);
      startDateSelection(current.startIndex);
    }, 300);
  }

  function handleDateSelectionPointerMove(
    event: ReactPointerEvent<HTMLDivElement>,
  ) {
    const current = dateSelectionPointerRef.current;
    if (!current || current.pointerId !== event.pointerId) {
      return;
    }

    if (!current.active) {
      const movedDistance = Math.hypot(
        event.clientX - current.startX,
        event.clientY - current.startY,
      );
      if (movedDistance > 10) {
        clearDateSelectionHoldTimer();
        dateSelectionPointerRef.current = null;
      }
      return;
    }

    event.preventDefault();
    const dayIndex = dayIndexFromPointerPosition(event);
    if (dayIndex !== null) {
      extendDateSelection(dayIndex);
    }
  }

  function handleDateSelectionPointerUp(
    event: ReactPointerEvent<HTMLDivElement>,
  ) {
    const current = dateSelectionPointerRef.current;
    const shouldFinish = Boolean(
      current && current.pointerId === event.pointerId && current.active,
    );
    clearDateSelectionHoldTimer();
    dateSelectionPointerRef.current = null;

    if (shouldFinish) {
      cancelCalendarSwipe();
      suppressNextMonthDateClick();
      event.preventDefault();
      finishDateSelection();
    }
  }

  function handleCalendarSwipeTouchStart(
    event: ReactTouchEvent<HTMLDivElement>,
  ) {
    if (event.touches.length !== 1) {
      cancelCalendarSwipe();
      return;
    }

    suppressTimeSelectionFinishRef.current = false;
    const touch = event.touches[0];
    calendarSwipeTouchRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      swiping: false,
    };
  }

  function handleCalendarSwipeTouchMove(event: ReactTouchEvent<HTMLDivElement>) {
    const current = calendarSwipeTouchRef.current;
    if (!current || event.touches.length !== 1) {
      cancelCalendarSwipe();
      return;
    }
    if (dateSelectionPointerRef.current?.active) {
      cancelCalendarSwipe();
      return;
    }

    const touch = event.touches[0];
    const deltaX = touch.clientX - current.startX;
    const deltaY = touch.clientY - current.startY;
    const distanceX = Math.abs(deltaX);
    const distanceY = Math.abs(deltaY);

    if (distanceY > 30 && distanceY > distanceX) {
      cancelCalendarSwipe();
      return;
    }

    if (distanceX > 16 && distanceX > distanceY * 1.35) {
      current.swiping = true;
      if (view !== "month") {
        suppressTimeSelectionFinishRef.current = true;
        setTimeSelection(null);
      }
      event.preventDefault();
      clearDateSelectionHoldTimer();
      dateSelectionPointerRef.current = null;
    }
  }

  function handleCalendarSwipeTouchEnd(event: ReactTouchEvent<HTMLDivElement>) {
    const current = calendarSwipeTouchRef.current;
    cancelCalendarSwipe();

    if (
      !current ||
      event.changedTouches.length === 0 ||
      dateSelectionPointerRef.current?.active
    ) {
      return;
    }

    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - current.startX;
    const deltaY = touch.clientY - current.startY;
    const distanceX = Math.abs(deltaX);
    const distanceY = Math.abs(deltaY);

    if (distanceX < 64 || distanceX < distanceY * 1.35) {
      return;
    }

    if (view !== "month") {
      suppressTimeSelectionFinishRef.current = true;
    }
    event.preventDefault();
    suppressNextMonthDateClick();
    onDateChange(moveCalendarView(selectedDate, view, deltaX < 0 ? 1 : -1));
  }

  function handleCalendarTimeGridPointerUp(
    event: ReactPointerEvent<HTMLDivElement>,
  ) {
    if (
      suppressTimeSelectionFinishRef.current ||
      calendarSwipeTouchRef.current?.swiping
    ) {
      suppressTimeSelectionFinishRef.current = false;
      setTimeSelection(null);
      event.preventDefault();
      return;
    }

    finishTimeSelection();
  }

  function finishDateSelection() {
    if (!dateSelection) {
      return;
    }

    const startIndex = Math.min(dateSelection.startIndex, dateSelection.endIndex);
    const endIndex = Math.max(dateSelection.startIndex, dateSelection.endIndex);
    const startDate = getLocalDate(gridDates[startIndex]);
    const endDate = getLocalDate(gridDates[endIndex]);
    if (startIndex === endIndex) {
      onDateChange(startDate);
      setDateSelection(null);
      return;
    }

    if (editingEventId !== null) {
      onCancelEdit();
    }
    onDateChange(startDate);
    onFormChange({
      ...createCalendarForm(startDate),
      entry_type: "event",
      end_date: endDate,
      all_day: true,
      start_time: "00:00",
      end_time: "23:59",
    });
    setCreatePanel("event");
    setCreateMenuOpen(false);
    setDateSelection(null);
  }

  function isDateSelectedForRange(dayIndex: number) {
    if (!dateSelection) {
      return false;
    }
    const start = Math.min(dateSelection.startIndex, dateSelection.endIndex);
    const end = Math.max(dateSelection.startIndex, dateSelection.endIndex);
    return dayIndex >= start && dayIndex <= end;
  }

  const draftDayIndex = gridDates.findIndex(
    (date) => getLocalDate(date) === form.date,
  );
  const draftStartSlot = timeSelection
    ? Math.min(timeSelection.startSlot, timeSelection.endSlot)
    : timeValueToSlot(form.start_time, 18);
  const draftEndSlot = timeSelection
    ? Math.min(Math.max(timeSelection.startSlot, timeSelection.endSlot) + 1, 48)
    : Math.max(timeValueToSlot(form.end_time, draftStartSlot + 2, Math.ceil), draftStartSlot + 1);
  const newEntryOpen = createPanel === "event" && editingEventId === null;
  const draftPreview =
    view !== "month" &&
    (timeSelection || (newEntryOpen && !form.all_day && draftDayIndex >= 0))
      ? {
          dayIndex: timeSelection?.dayIndex ?? draftDayIndex,
          startSlot: draftStartSlot,
          endSlot: Math.min(draftEndSlot, 48),
          title: (newEntryOpen && form.title.trim()) || "Neuer Eintrag",
          time: timeSelection
            ? `${timeSlotLabel(draftStartSlot)} - ${timeSlotEndLabel(draftEndSlot)}`
            : `${form.start_time} - ${form.end_time || timeSlotEndLabel(draftEndSlot)}`,
        }
      : null;

  return (
    <div className="calendar-layout">
      <section className="section calendar-section">
        <div className="calendar-toolbar">
          <div>
            <p className="eyebrow">{formatDate(selectedDate)}</p>
            <h2>{toolbarTitle}</h2>
          </div>
          <div className="calendar-controls">
            <div className="calendar-view-switch" aria-label="Kalenderansicht">
              {[
                { id: "day", label: "Tag" },
                { id: "week", label: "Woche" },
                { id: "month", label: "Monat" },
              ].map((calendarView) => (
                <button
                  className={calendarView.id === view ? "active" : ""}
                  key={calendarView.id}
                  onClick={() => onViewChange(calendarView.id as CalendarView)}
                  type="button"
                >
                  {calendarView.label}
                </button>
              ))}
            </div>
            <button
              className="button secondary calendar-groups-toggle"
              onClick={() => setCalendarGroupsOpen(true)}
              type="button"
            >
              <Menu size={16} />
              Gruppen
            </button>
            <div className="calendar-nav">
              <button
                className="icon-button"
                onClick={() =>
                  onDateChange(moveCalendarView(selectedDate, view, -1))
                }
                title="Vorheriger Zeitraum"
                type="button"
              >
                <ChevronLeft size={17} />
              </button>
              <button
                className="button secondary"
                onClick={() => onDateChange(today)}
                type="button"
              >
                Heute
              </button>
              <button
                className="icon-button"
                onClick={() =>
                  onDateChange(moveCalendarView(selectedDate, view, 1))
                }
                title="Naechster Zeitraum"
                type="button"
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        </div>
        <CalendarIcsTransfer groups={groups} sources={icsSources} onDeleteSource={requestCalendarDeletion} userId={userId} timezone={timezone} onTimezoneChange={onTimezoneChange}
          start={`${getLocalDate(gridStart)}T00:00:00`} end={`${getLocalDate(addDays(gridDates[gridDates.length - 1], 1))}T00:00:00`}
          onImported={onImported} />
        {icsError && <div className="notice error" role="alert">{icsError}</div>}
        {view === "month" ? (
          <>
            <div className="calendar-weekdays" aria-hidden="true">
              {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((weekday) => (
                <span key={weekday}>{weekday}</span>
              ))}
            </div>
            <div
              className={`calendar-grid ${dateSelection ? "selecting" : ""}`}
              onPointerCancel={() => {
                cancelDateSelection();
                cancelCalendarSwipe();
              }}
              onPointerLeave={(event) => {
                if (event.pointerType === "mouse") {
                  cancelDateSelection();
                }
              }}
              onPointerMove={handleDateSelectionPointerMove}
              onPointerUp={handleDateSelectionPointerUp}
              onTouchCancel={cancelCalendarSwipe}
              onTouchEnd={handleCalendarSwipeTouchEnd}
              onTouchMove={handleCalendarSwipeTouchMove}
              onTouchStart={handleCalendarSwipeTouchStart}
            >
              {gridDates.map((date, dayIndex) => {
                const dateValue = getLocalDate(date);
                const dayOccurrences = occurrencesByDate.get(dateValue) ?? [];
                const dayClasses = [
                  "calendar-day",
                  dateValue === selectedDate ? "selected" : "",
                  isDateSelectedForRange(dayIndex) ? "range" : "",
                  dateValue === today ? "today" : "",
                  date.getMonth() !== selectedMonth ? "outside" : "",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <button
                    className={dayClasses}
                    data-calendar-day-index={dayIndex}
                    key={dateValue}
                    onClick={() => {
                      if (suppressMonthDateClickRef.current) {
                        clearMonthDateClickSuppression();
                        return;
                      }
                      onDateChange(dateValue);
                    }}
                    onPointerDown={(event) => {
                      handleDateSelectionPointerDown(dayIndex, event);
                    }}
                    onPointerEnter={() => extendDateSelection(dayIndex)}
                    type="button"
                  >
                    <span className="day-number">{date.getDate()}</span>
                    <span className="day-events">
                      {dayOccurrences.slice(0, 3).map(renderOccurrenceChip)}
                      {dayOccurrences.length > 3 && (
                        <span className="calendar-more">
                          +{dayOccurrences.length - 3}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div
            className={`calendar-time-grid ${view}`}
            onTouchCancel={cancelCalendarSwipe}
            onTouchEnd={handleCalendarSwipeTouchEnd}
            onTouchMove={handleCalendarSwipeTouchMove}
            onTouchStart={handleCalendarSwipeTouchStart}
            onPointerLeave={() => setTimeSelection(null)}
            onPointerUp={handleCalendarTimeGridPointerUp}
          >
            <span className="time-grid-corner" />
            {gridDates.map((date) => {
              const dateValue = getLocalDate(date);
              return (
                <button
                  className={`time-grid-header ${dateValue === selectedDate ? "selected" : ""}`}
                  key={`header-${dateValue}`}
                  onClick={() => onDateChange(dateValue)}
                  style={{ gridColumn: gridDates.indexOf(date) + 2 }}
                  type="button"
                >
                  <span>
                    {new Intl.DateTimeFormat("de-DE", { weekday: "short" }).format(
                      date,
                    )}
                  </span>
                  <strong>{date.getDate()}</strong>
                </button>
              );
            })}
            <span className="all-day-grid-label">Ganztag</span>
            {gridDates.map((date, dayIndex) => {
              const dateValue = getLocalDate(date);
              const allDayOccurrences = (occurrencesByDate.get(dateValue) ?? []).filter(
                (occurrence) => occurrence.allDay,
              );
              return (
                <div
                  className="all-day-grid-cell"
                  key={`all-day-${dateValue}`}
                  style={{ gridColumn: dayIndex + 2 }}
                >
                  {allDayOccurrences.map((occurrence) => (
                    <button
                      className={`all-day-grid-entry ${occurrence.event.entry_type} ${
                        occurrence.event.is_completed ? "completed" : ""
                      }`}
                      key={`all-day-entry-${occurrence.key}`}
                      onClick={() => selectOccurrence(occurrence)}
                      style={{ borderLeftColor: occurrenceColor(occurrence) }}
                      title={`${formatOccurrenceTitle(occurrence)} | ${formatOccurrenceTime(
                        occurrence,
                      )}`}
                      type="button"
                    >
                      {formatOccurrenceTitle(occurrence)}
                    </button>
                  ))}
                </div>
              );
            })}
            {Array.from({ length: 48 }, (_, slot) => (
              <span
                className={`time-grid-label ${slot % 2 !== 0 ? "half" : ""}`}
                key={`label-${slot}`}
                style={{ gridRow: slot + timeGridRowOffset }}
              >
                {slot % 2 === 0 ? timeSlotLabel(slot) : ""}
              </span>
            ))}
            {gridDates.map((date, dayIndex) =>
              Array.from({ length: 48 }, (_, slot) => (
                <button
                  aria-label={`${formatDate(getLocalDate(date))} ${timeSlotLabel(slot)}`}
                  className={`time-grid-slot ${
                    isTimeSlotSelected(dayIndex, slot) ? "selecting" : ""
                  } ${slot % 2 !== 0 ? "half" : ""}`}
                  key={`${getLocalDate(date)}-${slot}`}
                  onPointerDown={(event) => {
                    event.preventDefault();
                    startTimeSelection(dayIndex, slot);
                  }}
                  onPointerEnter={() => extendTimeSelection(dayIndex, slot)}
                  style={{
                    gridColumn: dayIndex + 2,
                    gridRow: slot + timeGridRowOffset,
                  }}
                  type="button"
                />
              )),
            )}
            {gridDates.map((date, dayIndex) =>
              layoutTimedOccurrences(occurrencesByDate.get(getLocalDate(date)) ?? []).map(
                ({ occurrence, startSlot, endSlot, lane, laneCount }) => {
                  const title = formatOccurrenceTitle(occurrence);
                  const time = formatOccurrenceTime(occurrence);
                  const label = `${title} | ${time}`;
                  return (
                    <button
                      aria-label={label}
                      className={`time-grid-entry ${occurrence.event.entry_type} ${
                        occurrence.event.is_completed ? "completed" : ""
                      } ${endSlot - startSlot === 1 ? "compact" : ""}`}
                      key={`time-${occurrence.key}`}
                      onClick={() => selectOccurrence(occurrence)}
                      style={{
                        borderLeftColor: occurrenceColor(occurrence),
                        gridColumn: dayIndex + 2,
                        gridRow: `${startSlot + timeGridRowOffset} / ${endSlot + timeGridRowOffset}`,
                        "--calendar-entry-lane": lane,
                        "--calendar-entry-lanes": laneCount,
                      } as CSSProperties}
                      title={label}
                      type="button"
                    >
                      <strong>{title}</strong>
                      <span>{time}</span>
                    </button>
                  );
                },
              ),
            )}
            {draftPreview && (
              <div
                className={`time-grid-entry preview ${draftPreview.endSlot - draftPreview.startSlot === 1 ? "compact" : ""}`}
                style={{
                  gridColumn: draftPreview.dayIndex + 2,
                  gridRow: `${draftPreview.startSlot + timeGridRowOffset} / ${
                    draftPreview.endSlot + timeGridRowOffset
                  }`,
                }}
              >
                <strong>{draftPreview.title}</strong>
                <span>{draftPreview.time}</span>
              </div>
            )}
          </div>
        )}
        <div className="selected-day">
          <div className="section-header">
            <div>
              <p className="eyebrow">{formatDate(selectedDate)}</p>
              <h2>Eintraege</h2>
            </div>
          </div>
          <div className="agenda-list">
            {selectedOccurrences.length === 0 ? (
              <EmptyState label="Keine Eintraege" />
            ) : (
              selectedOccurrences.map((occurrence) => (
                <article
                  className={`agenda-item ${occurrence.event.entry_type} ${
                    occurrence.event.is_completed ? "completed" : ""
                  }`}
                  key={occurrence.key}
                >
                  {occurrence.event.entry_type === "task" ? (
                    <button
                      className="check-button"
                      onClick={() => onToggleTask(occurrence.event)}
                      title={
                        occurrence.event.is_completed
                          ? "Aufgabe oeffnen"
                          : "Aufgabe erledigen"
                      }
                      type="button"
                    >
                      {occurrence.event.is_completed ? (
                        <CheckCircle2 size={18} />
                      ) : (
                        <Circle size={18} />
                      )}
                    </button>
                  ) : (
                    <CalendarDays size={20} />
                  )}
                  <div>
                    <strong>{occurrence.event.title}</strong>
                    <span>
                      {formatOccurrenceTime(occurrence)}
                      {occurrence.event.location ? ` | ${occurrence.event.location}` : ""}
                      {occurrence.event.group_id
                        ? ` | ${groupById.get(occurrence.event.group_id)?.name ?? ""}`
                        : ""}
                    </span>
                    {occurrence.event.description && (
                      <p>{occurrence.event.description}</p>
                    )}
                    {occurrence.trainingPlanId && <>
                      <span className="training-plan-label"><Dumbbell size={14} />{occurrence.trainingPlanName ?? "Trainingsplan"}</span>
                      <TrainingOccurrenceActions occurrence={occurrence} sessions={trainingSessions}
                        busy={trainingScheduleBusy} onStart={onStartTraining} onShift={onShiftTraining} />
                    </>}
                  </div>
                  <div className="agenda-actions">
                    {getSuppressingGroup(occurrence) && (
                      <button
                        className="icon-button"
                        onClick={() => openSuppressionDraft(occurrence)}
                        title="Verdrängenden Termin anlegen"
                        type="button"
                      >
                        <CalendarPlus size={16} />
                      </button>
                    )}
                    {!occurrence.event.is_ics && <button
                      className="icon-button"
                      onClick={() => onEdit(occurrence.event)}
                      title={isCalendarSeries(occurrence.event) ? "Serie bearbeiten" : "Eintrag bearbeiten"}
                      type="button"
                    >
                      <Pencil size={16} />
                    </button>}
                    {occurrence.event.is_ics && <span className="muted-line">ICS{occurrence.event.ics_is_series ? "-Serie" : "-Termin"}</span>}
                    {occurrence.trainingPlanId ? renderTrainingOccurrenceDeleteButton(occurrence, true) : isCalendarSeries(occurrence.event) && (
                      <button
                        className="icon-button danger"
                        onClick={() => onDeleteOccurrence(occurrence)}
                        title="Nur dieses Serienvorkommen loeschen"
                        type="button"
                      >
                        <X size={16} />
                      </button>
                    )}
                    {(isCalendarSeries(occurrence.event) || !occurrence.trainingPlanId) && (
                      <button
                        className="icon-button danger"
                        onClick={() => requestCalendarDeletion(occurrence.event)}
                        title={isCalendarSeries(occurrence.event) ? "Serie löschen" : "Eintrag löschen"}
                        type="button"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
          <TrainingScheduleHistory events={events} selectedDate={selectedDate} busy={trainingScheduleBusy} onUndo={onUndoTrainingShift} />
        </div>
      </section>

      {seriesToDelete && (
        <CalendarSeriesDeleteDialog
          title={seriesToDelete.title}
          error={deletionError}
          onCancel={() => setSeriesToDelete(null)}
          onConfirm={(scope) => onDeleteSeries(seriesToDelete, scope)}
        />
      )}

      {calendarGroupsOpen && (
        <button
          aria-label="Kalendergruppen schliessen"
          className="calendar-groups-backdrop"
          onClick={() => setCalendarGroupsOpen(false)}
          type="button"
        />
      )}
      <aside
        aria-label="Kalendergruppen"
        className={`calendar-groups-drawer ${calendarGroupsOpen ? "open" : ""}`}
      >
        <div className="calendar-groups-drawer-head">
          <div>
            <p className="eyebrow">Kalender</p>
            <h3>Gruppen</h3>
          </div>
          <button
            className="icon-button"
            onClick={() => setCalendarGroupsOpen(false)}
            title="Schliessen"
            type="button"
          >
            <X size={18} />
          </button>
        </div>
        <div className="calendar-group-list">{renderCalendarGroupRows()}</div>
      </aside>

      <div className="calendar-sidebar">
        <div className="calendar-create-menu" ref={createMenuRef}>
          <button
            aria-expanded={createMenuOpen}
            className={`calendar-create-button ${createMenuOpen ? "active" : ""}`}
            onClick={() => setCreateMenuOpen((open) => !open)}
            type="button"
          >
            <Plus size={22} />
            <span>Erstellen</span>
            <ChevronDown size={16} />
          </button>
          {createMenuOpen && (
            <div className="calendar-create-options">
              <button onClick={openEventCreatePanel} type="button">
                <CalendarDays size={16} />
                Termin
              </button>
              <button onClick={openTrainingCreatePanel} type="button">
                <Dumbbell size={16} />
                Trainingsserie
              </button>
              <button onClick={openGroupCreatePanel} type="button">
                <Plus size={16} />
                Kalendergruppe
              </button>
            </div>
          )}
        </div>

        {createPanel === "occurrence" && selectedOccurrence && (
          <Panel
            title={formatOccurrenceTitle(selectedOccurrence)}
            actions={(
              <button className="icon-button" onClick={closeCreatePanel} title="Schliessen" type="button">
                <X size={18} />
              </button>
            )}
          >
            <p className="muted-line">{formatDate(selectedOccurrence.date)} · {formatOccurrenceTime(selectedOccurrence)}</p>
            {selectedOccurrence.event.location && <p className="muted-line">{selectedOccurrence.event.location}</p>}
            {selectedOccurrence.event.description && <p>{selectedOccurrence.event.description}</p>}
            <div className="form-actions calendar-occurrence-actions">
              {getSuppressingGroup(selectedOccurrence) && (
                <button className="button primary" onClick={() => openSuppressionDraft(selectedOccurrence)}
                  title="Verdrängenden Termin anlegen" type="button">
                  <CalendarPlus size={16} />
                  Verdrängenden Termin anlegen
                </button>
              )}
              {!selectedOccurrence.event.is_ics && (
                <button className="button secondary" onClick={() => onEdit(selectedOccurrence.event)}
                  title={occurrenceEditLabel} type="button">
                  <Pencil size={16} />
                  {occurrenceEditLabel}
                </button>
              )}
              {selectedOccurrence.trainingPlanId && renderTrainingOccurrenceDeleteButton(selectedOccurrence)}
              {(selectedOccurrenceIsSeries || !selectedOccurrence.trainingPlanId) && (
                <button className="button danger" onClick={() => requestCalendarDeletion(selectedOccurrence.event)}
                  title={occurrenceDeleteLabel} type="button">
                  <Trash2 size={16} />
                  {occurrenceDeleteLabel}
                </button>
              )}
            </div>
          </Panel>
        )}

        {createPanel === "event" && (
          <Panel
            actions={
              editingEventId === null ? (
                <button
                  className="icon-button"
                  onClick={closeCreatePanel}
                  title="Schliessen"
                  type="button"
                >
                  <X size={18} />
                </button>
              ) : undefined
            }
            title={
              editingEventId !== null
                ? editingEvent && isCalendarSeries(editingEvent)
                  ? "Serie bearbeiten"
                  : "Eintrag bearbeiten"
                : "Termin anlegen"
            }
          >
            <form className="form-grid calendar-form" onSubmit={submitEntryForm}>
              <TextInput
                label="Titel"
                onChange={(title) => onFormChange({ ...form, title })}
                required
                value={form.title}
              />
              <div className="time-fields">
                <DateInput
                  label="Datum"
                  onChange={(date) => onFormChange(withCalendarDate(form, date))}
                  value={form.date}
                />
                <DateInput
                  label="Bis"
                  onChange={(end_date) => onFormChange({ ...form, end_date })}
                  value={form.end_date}
                />
              </div>
              <label className="check-field">
                <input
                  checked={form.all_day}
                  onChange={(event) =>
                    onFormChange({ ...form, all_day: event.target.checked })
                  }
                  type="checkbox"
                />
                <span>Ganztagig</span>
              </label>
              {!form.all_day && (
                <div className="time-fields">
                  <TextInput
                    label="Anfang"
                    onChange={(start_time) =>
                      onFormChange({ ...form, start_time })
                    }
                    required
                    type="time"
                    value={form.start_time}
                  />
                  <TextInput
                    label="Ende"
                    onChange={(end_time) => onFormChange({ ...form, end_time })}
                    type="time"
                    value={form.end_time}
                  />
                </div>
              )}
              <TextInput
                label="Ort"
                onChange={(location) => onFormChange({ ...form, location })}
                value={form.location}
              />
              <label>
                <span>Gruppe</span>
                <select
                  onChange={(event) =>
                    onFormChange({ ...form, group_id: event.target.value })
                  }
                  value={form.group_id}
                >
                  <option value="">Ohne Gruppe</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </label>
              <TrainingSeriesPlans
                plans={trainingPlans}
                value={form.training_plan_ids}
                repeating={form.recurrence_frequency !== "none"}
                required={form.recurrence_frequency === "cycle"}
                onChange={(training_plan_ids) => {
                  const firstPlan = trainingPlans.find((plan) => String(plan.id) === training_plan_ids[0]);
                  const title = !form.title || form.title === "Training" ? firstPlan?.name ?? form.title : form.title;
                  onFormChange({ ...form, training_plan_ids, title });
                }}
              />
              <CalendarRecurrenceFields
                form={form}
                shifts={editingEvent?.shifts}
                deletedFrom={editingEvent?.occurrences_deleted_from}
                planNames={form.training_plan_ids.map((id) => trainingPlans.find((plan) => String(plan.id) === id)?.name)}
                onChange={(change) => onFormChange({ ...form, ...change })}
              />
              {editingEventId !== null && <TrainingScheduleHistory events={events.filter((event) => event.id === editingEventId)} busy={trainingScheduleBusy} onUndo={onUndoTrainingShift} />}
              <label>
                <span>Notizen</span>
                <textarea
                  onChange={(event) =>
                    onFormChange({ ...form, description: event.target.value })
                  }
                  value={form.description}
                />
              </label>
              <div className="form-actions">
                <button className="button primary" type="submit">
                  {editingEventId !== null ? (
                    <Pencil size={16} />
                  ) : (
                    <Plus size={16} />
                  )}
                  {editingEventId !== null ? "Speichern" : "Anlegen"}
                </button>
                {editingEventId !== null && (
                  <button
                    className="button secondary"
                    onClick={closeCreatePanel}
                    type="button"
                  >
                    <X size={16} />
                    Abbrechen
                  </button>
                )}
              </div>
            </form>
          </Panel>
        )}

        {createPanel === "group" && (
          <Panel
            title={
              editingGroupId === null ? "Kalendergruppe anlegen" : "Gruppe bearbeiten"
            }
          >
            <form className="form-grid group-form" onSubmit={onGroupSubmit}>
              <TextInput
                label={editingGroupId === null ? "Neue Gruppe" : "Gruppe bearbeiten"}
                onChange={(name) => onGroupFormChange({ ...groupForm, name })}
                required
                value={groupForm.name}
              />
              <label>
                <span>Farbe</span>
                <input
                  onChange={(event) =>
                    onGroupFormChange({ ...groupForm, color: event.target.value })
                  }
                  type="color"
                  value={groupForm.color}
                />
              </label>
              <label className="check-field calendar-wide-check">
                <input
                  checked={groupForm.hide_from_dashboard_and_month}
                  onChange={(event) =>
                    onGroupFormChange({
                      ...groupForm,
                      hide_from_dashboard_and_month: event.target.checked,
                    })
                  }
                  type="checkbox"
                />
                <span>Aus Dashboard und Monatsansicht ausblenden</span>
              </label>
              {groups.some((group) => group.id !== editingGroupId) && (
                <div className="calendar-link-options">
                  <span>Kalender verdrängen</span>
                  {groups
                    .filter((group) => group.id !== editingGroupId)
                    .map((group) => (
                      <label className="check-field" key={group.id}>
                        <input
                          checked={groupForm.suppresses_group_ids.includes(group.id)}
                          onChange={() => toggleSuppressedGroup(group.id)}
                          type="checkbox"
                        />
                        <span>{group.name}</span>
                      </label>
                    ))}
                </div>
              )}
              <div className="form-actions">
                <button className="button secondary" type="submit">
                  {editingGroupId === null ? (
                    <Plus size={16} />
                  ) : (
                    <Pencil size={16} />
                  )}
                  {editingGroupId === null ? "Gruppe anlegen" : "Speichern"}
                </button>
                <button
                  className="button secondary"
                  onClick={closeCreatePanel}
                  type="button"
                >
                  <X size={16} />
                  {editingGroupId === null ? "Schliessen" : "Abbrechen"}
                </button>
              </div>
            </form>
          </Panel>
        )}

        <div className="mini-calendar">
          <div className="mini-calendar-head">
            <strong>{formatMonth(selectedDate)}</strong>
            <div>
              <button
                className="icon-button compact"
                onClick={() => onDateChange(moveCalendarMonth(selectedDate, -1))}
                title="Vorheriger Monat"
                type="button"
              >
                <ChevronLeft size={15} />
              </button>
              <button
                className="icon-button compact"
                onClick={() => onDateChange(moveCalendarMonth(selectedDate, 1))}
                title="Naechster Monat"
                type="button"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
          <div className="mini-calendar-weekdays" aria-hidden="true">
            {["M", "D", "M", "D", "F", "S", "S"].map((weekday, index) => (
              <span key={`${weekday}-${index}`}>{weekday}</span>
            ))}
          </div>
          <div className="mini-calendar-grid">
            {miniMonthDates.map((date) => {
              const dateValue = getLocalDate(date);
              const dayClasses = [
                "mini-calendar-day",
                dateValue === selectedDate ? "selected" : "",
                dateValue === today ? "today" : "",
                date.getMonth() !== selectedMonth ? "outside" : "",
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <button
                  className={dayClasses}
                  key={`mini-${dateValue}`}
                  onClick={() => onDateChange(dateValue)}
                  type="button"
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>
        </div>

        <div className="calendar-groups-desktop">
          <Panel title="Kalendergruppen">
            <div className="calendar-group-list">
              {renderCalendarGroupRows()}
            </div>
          </Panel>
        </div>

      </div>
    </div>
  );
}

function MealPrepPlanner({
  foods,
  mealLogs,
  onDateChange,
  onDeductMealLogInventory,
  onMealPrepChange,
  productUnits,
  recipes,
  selectedDate,
  userId,
}: {
  foods: Food[];
  mealLogs: MealLog[];
  onDateChange: (value: string) => void;
  onDeductMealLogInventory: (mealLogId: number) => Promise<boolean> | boolean;
  onMealPrepChange: (
    date: string,
    slotId: MealPrepSlotKey,
    value: string,
  ) => Promise<void> | void;
  productUnits: ProductUnit[];
  recipes: Recipe[];
  selectedDate: string;
  userId: number;
}) {
  const [startDate] = useState(selectedDate);
  const weekDates = mealPrepWeekDates(startDate);
  const lastDate = getLocalDate(weekDates[weekDates.length - 1]);
  const today = getLocalDate();
  const sortedRecipes = [...recipes].sort((first, second) =>
    first.name.localeCompare(second.name, "de-DE"),
  );
  const sortedFoods = [...foods].sort((first, second) =>
    first.name.localeCompare(second.name, "de-DE"),
  );
  const weekDateValues = new Set(weekDates.map((date) => getLocalDate(date)));
  const weekMealPrepLogs = mealLogs.filter(
    (mealLog) =>
      mealLog.meal_source === mealPrepSource &&
      weekDateValues.has(getMealLogDate(mealLog)) &&
      (mealLog.user_id === null ||
        mealLog.user_id === undefined ||
        mealLog.user_id === userId),
  );
  const bookedCount = weekMealPrepLogs.filter(
    (mealLog) => mealLog.inventory_deducted_at,
  ).length;

  function mealLogForSlot(date: string, slot: (typeof mealPrepSlots)[number]) {
    return (
      mealLogs.find((mealLog) =>
        isMealPrepSlotLog(mealLog, date, slot, userId),
      ) ?? null
    );
  }

  function foodMealPrepOptionLabel(food: Food) {
    const unit = productUnitNameForFood(food, productUnits) || "g";
    const quantity = normalizedUnitName(unit) === "g" ? "100" : "1";
    return `${food.name}${food.brand ? ` | ${food.brand}` : ""} (${quantity} ${unit})`;
  }

  function statusLabel(mealLog: MealLog | null) {
    if (!mealLog) {
      return "Nicht geplant";
    }
    return mealLog.inventory_deducted_at ? "Gebucht" : "Bestand geplant";
  }

  return (
    <div className="mealprep-planner">
      <div className="mealprep-header">
        <div>
          <p className="eyebrow">{formatDate(startDate)} – {formatDate(lastDate)}</p>
          <h3>Mealprep</h3>
        </div>
        <div className="mealprep-summary">
          <span>{weekMealPrepLogs.length} geplant</span>
          <span>{bookedCount} gebucht</span>
        </div>
      </div>

      <div className="mealprep-grid">
        {weekDates.map((date) => {
          const dateValue = getLocalDate(date);
          const isSelected = dateValue === selectedDate;
          const isToday = dateValue === today;

          return (
            <article
              className={`mealprep-day-card ${isSelected ? "selected" : ""} ${
                isToday ? "today" : ""
              }`}
              key={dateValue}
            >
              <button
                className="mealprep-day-head"
                onClick={() => onDateChange(dateValue)}
                type="button"
              >
                <span>
                  {new Intl.DateTimeFormat("de-DE", { weekday: "short" }).format(
                    date,
                  )}
                </span>
                <strong>{date.getDate()}</strong>
              </button>

              <div className="mealprep-slots">
                {mealPrepSlots.map((slot) => {
                  const mealLog = mealLogForSlot(dateValue, slot);
                  const selectionValue = mealPrepSelectionValueFromLog(mealLog);
                  const booked = Boolean(mealLog?.inventory_deducted_at);

                  return (
                    <div className="mealprep-slot-row" key={slot.id}>
                      <div className="mealprep-slot-label">
                        <span>{slot.label}</span>
                        <small>{slot.time}</small>
                      </div>
                      <select
                        aria-label={`${slot.label} ${formatDate(dateValue)}`}
                        onChange={(event) =>
                          void onMealPrepChange(dateValue, slot.id, event.target.value)
                        }
                        value={selectionValue}
                      >
                        <option value="">Nicht geplant</option>
                        <optgroup label="Gerichte">
                          {sortedRecipes.map((recipe) => (
                            <option key={recipe.id} value={`recipe:${recipe.id}`}>
                              {recipe.name}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="Lebensmittel">
                          {sortedFoods.map((food) => (
                            <option key={food.id} value={`food:${food.id}`}>
                              {foodMealPrepOptionLabel(food)}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                      <div className="mealprep-slot-actions">
                        <span
                          className={`mealprep-status ${
                            mealLog ? (booked ? "booked" : "pending") : "empty"
                          }`}
                        >
                          {statusLabel(mealLog)}
                        </span>
                        {mealLog && !booked && (
                          <button
                            className="button secondary mealprep-book-button"
                            onClick={() => void onDeductMealLogInventory(mealLog.id)}
                            type="button"
                          >
                            <Check size={15} />
                            Bestand buchen
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function InventoryPage({
  activeMasterDataTab,
  categories,
  editingFoodId,
  editingItemId,
  editingProductGroupId,
  editingProductUnitId,
  editingStorageLocationId,
  foodForm,
  foods,
  form,
  inventory,
  inventoryCategory,
  inventoryCreateOpen,
  inventoryDecreaseBusy,
  inventoryError,
  inventorySearch,
  inventoryStatus,
  inventoryWarnings,
  masterProductGroupForm,
  masterProductUnitForm,
  onCancelEditingFood,
  onCancelEditingProductGroup,
  onCancelEditingProductUnit,
  onCancelEditingStorageLocation,
  onCancelEdit,
  onCategoryChange,
  onCreateInventoryItem,
  onDelete,
  onDeleteFood,
  onDeleteProductGroup,
  onDeleteProductUnit,
  onDeleteStorageLocation,
  onDecrease,
  onEdit,
  onEditFood,
  onEditProductGroup,
  onEditProductUnit,
  onEditStorageLocation,
  onFoodFormChange,
  onFormChange,
  onGroupDelete,
  onGroupFormChange,
  onGroupSubmit,
  onIncrease,
  onMasterProductGroupFormChange,
  onMasterProductGroupSubmit,
  onMasterProductUnitFormChange,
  onMasterProductUnitSubmit,
  onReceiptBook,
  onReceiptPreview,
  onSearchChange,
  onStorageLocationFormChange,
  onStorageLocationSubmit,
  onStatusChange,
  onFoodSubmit,
  onSubmit,
  onUnitDelete,
  onUnitFormChange,
  onUnitSubmit,
  productGroupForm,
  productGroups,
  productUnitForm,
  productUnits,
  storageLocationForm,
  storageLocations,
}: {
  activeMasterDataTab: MasterDataTab;
  categories: string[];
  editingFoodId: number | null;
  editingItemId: number | null;
  editingProductGroupId: number | null;
  editingProductUnitId: number | null;
  editingStorageLocationId: number | null;
  foodForm: FoodForm;
  foods: Food[];
  form: InventoryForm;
  inventory: InventoryItem[];
  inventoryCategory: string;
  inventoryCreateOpen: boolean;
  inventoryDecreaseBusy: boolean;
  inventoryError?: string | null;
  inventorySearch: string;
  inventoryStatus: string;
  inventoryWarnings: InventoryWarnings;
  masterProductGroupForm: ProductGroupForm;
  masterProductUnitForm: ProductUnitForm;
  onCancelEditingFood: () => void;
  onCancelEditingProductGroup: () => void;
  onCancelEditingProductUnit: () => void;
  onCancelEditingStorageLocation: () => void;
  onCancelEdit: () => void;
  onCategoryChange: (value: string) => void;
  onCreateInventoryItem: () => void;
  onDelete: (id: number) => void;
  onDeleteFood: (id: number) => void;
  onDeleteProductGroup: (id: number) => void;
  onDeleteProductUnit: (id: number) => void;
  onDeleteStorageLocation: (id: number) => void;
  onDecrease: (item: InventoryItem) => void;
  onEdit: (item: InventoryItem) => void;
  onEditFood: (food: Food) => void;
  onEditProductGroup: (group: ProductGroup) => void;
  onEditProductUnit: (unit: ProductUnit) => void;
  onEditStorageLocation: (location: StorageLocation) => void;
  onFoodFormChange: (value: FoodForm) => void;
  onFormChange: (value: InventoryForm) => void;
  onGroupDelete: (id: number) => void;
  onGroupFormChange: (value: ProductGroupForm) => void;
  onGroupSubmit: (event: FormEvent) => Promise<boolean>;
  onIncrease: (id: number) => void;
  onMasterProductGroupFormChange: (value: ProductGroupForm) => void;
  onMasterProductGroupSubmit: (event: FormEvent) => Promise<boolean>;
  onMasterProductUnitFormChange: (value: ProductUnitForm) => void;
  onMasterProductUnitSubmit: (event: FormEvent) => Promise<boolean>;
  onReceiptBook: (
    request: ReceiptImportBookRequest,
  ) => Promise<ReceiptImportBookResult>;
  onReceiptPreview: (
    filename: string,
    contentBase64: string,
  ) => Promise<ReceiptImportPreview>;
  onSearchChange: (value: string) => void;
  onStorageLocationFormChange: (value: StorageLocationForm) => void;
  onStorageLocationSubmit: (event: FormEvent) => Promise<void> | void;
  onStatusChange: (value: string) => void;
  onFoodSubmit: (event: FormEvent) => Promise<boolean>;
  onSubmit: (event: FormEvent) => void;
  onUnitDelete: (id: number) => void;
  onUnitFormChange: (value: ProductUnitForm) => void;
  onUnitSubmit: (event: FormEvent) => Promise<boolean>;
  productGroupForm: ProductGroupForm;
  productGroups: ProductGroup[];
  productUnitForm: ProductUnitForm;
  productUnits: ProductUnit[];
  storageLocationForm: StorageLocationForm;
  storageLocations: StorageLocation[];
}) {
  const [productGroupUiOpen, setProductGroupUiOpen] = useState(false);
  const [productUnitUiOpen, setProductUnitUiOpen] = useState(false);
  const [columnEditorOpen, setColumnEditorOpen] = useState(false);
  const columnEditorRef = useCloseOnOutsideClick<HTMLDivElement>(
    columnEditorOpen,
    () => setColumnEditorOpen(false),
  );
  const [inventoryLocation, setInventoryLocation] = useState("all");
  const [visibleColumnKeys, setVisibleColumnKeys] = useState<
    InventoryColumnKey[]
  >(getInitialInventoryVisibleColumns);
  const [receiptImportOpen, setReceiptImportOpen] = useState(false);
  const [receiptImportFile, setReceiptImportFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] =
    useState<ReceiptImportPreview | null>(null);
  const [receiptRows, setReceiptRows] = useState<ReceiptImportBookItem[]>([]);
  const [receiptPurchaseDate, setReceiptPurchaseDate] = useState(getLocalDate());
  const [receiptStorageLocation, setReceiptStorageLocation] = useState("");
  const [receiptImportBusy, setReceiptImportBusy] = useState(false);
  const [receiptImportMessage, setReceiptImportMessage] = useState("");

  useEffect(() => {
    writeStoredValue(
      inventoryColumnStorageKey,
      JSON.stringify(visibleColumnKeys),
    );
  }, [visibleColumnKeys]);

  const visibleColumns = inventoryColumnDefinitions.filter((column) =>
    visibleColumnKeys.includes(column.key),
  );
  const locationOptions = Array.from(
    new Set(
      [
        ...storageLocations.map((location) => location.name),
        ...inventory
          .map((item) => item.storage_location)
          .filter((location): location is string => Boolean(location)),
      ],
    ),
  );
  const storageLocationSelectOptions = Array.from(
    new Set(
      [...locationOptions, form.storage_location].filter(
        (location): location is string => Boolean(location?.trim()),
      ),
    ),
  );
  const displayedInventory = inventory.filter(
    (item) =>
      inventoryLocation === "all" ||
      item.storage_location === inventoryLocation,
  );
  const totalInventoryValue = displayedInventory.reduce(
    (sum, item) => sum + (item.price ?? 0) * item.quantity,
    0,
  );
  const expiredCount = displayedInventory.filter(
    (item) => daysUntil(item.expiry_date) < 0,
  ).length;
  const overdueCount = displayedInventory.filter(
    (item) => daysUntil(item.expiry_date) === 0,
  ).length;
  const dueSoonCount = displayedInventory.filter((item) => {
    const distance = daysUntil(item.expiry_date);
    return distance >= 0 && distance <= 5;
  }).length;
  const lowStockCount = inventoryWarnings.low_stock.length;
  const inventoryDisplayContext: InventoryDisplayContext = {
    lowStockFoodIds: new Set(inventoryWarnings.low_stock.map((stock) => stock.food_id)),
    productUnits,
  };
  const selectedInventoryFood =
    foods.find((food) => String(food.id) === form.food_id) ?? null;
  const selectedInventoryFoodUnit = selectedInventoryFood
    ? productUnitNameForFood(selectedInventoryFood, productUnits)
    : "";
  const foodInventoryUnits = selectedInventoryFood ? foodInventoryUnitNames(selectedInventoryFood, productUnits) : [];
  const originalInventoryItem = inventory.find((item) => item.id === editingItemId);
  const originalFoodUnit = originalInventoryItem?.food_id === selectedInventoryFood?.id
    ? originalInventoryItem?.unit ?? ""
    : "";
  const foodInventoryUnitOptions = unitOptionsWithCurrent(foodInventoryUnits, originalFoodUnit);
  const selectedFoodInventoryUnit = foodInventoryUnitOptions.find(
    (option) => normalizedUnitName(option.value) === normalizedUnitName(form.unit),
  )?.value ?? "";
  const useOriginalInventoryConversion = originalInventoryItem && originalFoodUnit
    && normalizedUnitName(originalFoodUnit) === normalizedUnitName(form.unit)
    && !foodInventoryUnits.some((unit) => normalizedUnitName(unit) === normalizedUnitName(form.unit));
  const inventoryNutrition = selectedInventoryFood ?? originalInventoryItem;

  function selectInventoryFood(food: Food) {
    const nextForm = createInventoryFormFromFood(
      food,
      productGroups,
      productUnits,
    );
    const preserveExistingDetails = editingItemId !== null && form.food_id !== "";
    const preserveManualStorageLocation =
      form.food_id === "" && form.storage_location && !form.food_query.trim();
    onFormChange({
      ...nextForm,
      expected_updated_at: form.expected_updated_at,
      food_query: formatFoodSuggestionLabel(food),
      quantity: form.quantity || nextForm.quantity,
      minimum_quantity: preserveExistingDetails
        ? form.minimum_quantity || nextForm.minimum_quantity
        : nextForm.minimum_quantity,
      storage_location: preserveManualStorageLocation
        ? form.storage_location
        : nextForm.storage_location,
      purchase_date: form.purchase_date || nextForm.purchase_date,
      price: form.price || nextForm.price,
      barcode: preserveExistingDetails
        ? form.barcode || nextForm.barcode
        : nextForm.barcode,
      image_path: form.image_path,
      notes: form.notes,
    });
  }

  function searchInventoryFood(query: string) {
    const selectedFood = findFoodBySuggestion(foods, query);
    if (selectedFood) {
      selectInventoryFood(selectedFood);
      return;
    }

    onFormChange({
      ...form,
      food_id: "",
      food_query: query,
    });
  }

  function selectProductGroup(productGroupId: string) {
    const productGroup = productGroups.find(
      (group) => String(group.id) === productGroupId,
    );
    onFormChange({
      ...form,
      product_group_id: productGroupId,
      category: productGroup?.name ?? "",
      expiry_days:
        productGroup?.default_expiry_days === null ||
        productGroup?.default_expiry_days === undefined
          ? form.expiry_days
          : String(productGroup.default_expiry_days),
      storage_location:
        productGroup?.default_storage_location ?? form.storage_location,
    });
  }

  function selectProductUnit(productUnitId: string) {
    if (selectedInventoryFood) {
      const previousFactor = foodQuantityToGrams(selectedInventoryFood, 1, form.unit, productUnits);
      const nextFactor = foodQuantityToGrams(selectedInventoryFood, 1, productUnitId, productUnits);
      const price = optionalNumber(form.price);
      onFormChange({
        ...form, unit: productUnitId,
        price: price !== null && previousFactor > 0 && nextFactor > 0
          ? String(normalizeFractionalQuantityValue(price * nextFactor / previousFactor)) : form.price,
        minimum_quantity: previousFactor > 0 && nextFactor > 0
          ? String(normalizeFractionalQuantityValue(toQuantityNumber(form.minimum_quantity, 0) * previousFactor / nextFactor))
          : form.minimum_quantity,
      });
      return;
    }
    const productUnit = productUnits.find(
      (unit) => String(unit.id) === productUnitId,
    );
    const conversion = defaultConversionForProductUnit(
      productUnit ?? { name: form.unit },
      form.serving_size,
      form.serving_unit,
    );
    onFormChange({
      ...form,
      product_unit_id: productUnitId,
      unit: productUnit?.name ?? form.unit,
      ...conversion,
    });
  }

  async function submitProductGroupAndClose(event: FormEvent) {
    if (await onGroupSubmit(event)) {
      setProductGroupUiOpen(false);
    }
  }

  async function submitProductUnitAndClose(event: FormEvent) {
    if (await onUnitSubmit(event)) setProductUnitUiOpen(false);
  }

  function toggleColumn(columnKey: InventoryColumnKey) {
    setVisibleColumnKeys((current) =>
      current.includes(columnKey)
        ? current.filter((key) => key !== columnKey)
        : [...current, columnKey],
    );
  }

  function readReceiptFileAsBase64(file: File) {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.addEventListener("load", () => {
        const value = String(reader.result ?? "");
        resolve(value.includes(",") ? value.split(",")[1] : value);
      });
      reader.addEventListener("error", () =>
        reject(new Error("Kassenzettel konnte nicht gelesen werden")),
      );
      reader.readAsDataURL(file);
    });
  }

  function receiptPreviewItemToBookItem(
    item: ReceiptImportPreview["items"][number],
  ): ReceiptImportBookItem {
    const matchedFood = item.matched_food ?? null;
    return {
      source_index: item.source_index,
      raw_name: item.raw_name,
      name: matchedFood?.name ?? item.name,
      food_id: matchedFood?.id ?? null,
      quantity: formatFractionalQuantity(item.quantity),
      unit: item.unit,
      unit_price: toFormValue(item.unit_price),
      total_price: toFormValue(item.total_price),
      storage_location: matchedFood?.storage_location ?? "",
      book: item.status === "ready",
    };
  }

  function resetReceiptImport() {
    setReceiptImportFile(null);
    setReceiptPreview(null);
    setReceiptRows([]);
    setReceiptPurchaseDate(getLocalDate());
    setReceiptStorageLocation("");
    setReceiptImportMessage("");
  }

  async function submitReceiptPreview(event: FormEvent) {
    event.preventDefault();
    if (!receiptImportFile) {
      setReceiptImportMessage("Bitte zuerst einen PDF-Kassenzettel auswaehlen.");
      return;
    }

    try {
      setReceiptImportBusy(true);
      setReceiptImportMessage("");
      const contentBase64 = await readReceiptFileAsBase64(receiptImportFile);
      const preview = await onReceiptPreview(
        receiptImportFile.name,
        contentBase64,
      );
      setReceiptPreview(preview);
      setReceiptRows(preview.items.map(receiptPreviewItemToBookItem));
      setReceiptPurchaseDate(preview.receipt_date ?? getLocalDate());
      setReceiptImportMessage(
        `${preview.imported_count} bereit, ${preview.review_count} zur Korrektur, ${preview.ignored_count} ignoriert.`,
      );
    } catch (error) {
      setReceiptImportMessage(
        error instanceof Error ? error.message : "Kassenzettel konnte nicht gelesen werden.",
      );
    } finally {
      setReceiptImportBusy(false);
    }
  }

  function updateReceiptRow(
    sourceIndex: number,
    patch: Partial<ReceiptImportBookItem>,
  ) {
    setReceiptRows((current) =>
      current.map((row) =>
        row.source_index === sourceIndex ? { ...row, ...patch } : row,
      ),
    );
  }

  function selectReceiptFood(sourceIndex: number, foodId: string) {
    const food = foods.find((item) => String(item.id) === foodId) ?? null;
    if (!food) {
      updateReceiptRow(sourceIndex, { food_id: null });
      return;
    }

    const productUnit = productUnits.find(
      (unit) => unit.id === food.product_unit_id,
    );
    updateReceiptRow(sourceIndex, {
      food_id: food.id,
      name: food.name,
      unit: productUnit?.name ?? food.serving_unit,
      storage_location: food.storage_location ?? "",
      book: true,
    });
  }

  async function submitReceiptBooking() {
    const selectedRows = receiptRows.filter((row) => row.book);
    if (selectedRows.length === 0) {
      setReceiptImportMessage("Bitte mindestens eine Zeile zum Buchen auswaehlen.");
      return;
    }

    try {
      setReceiptImportBusy(true);
      const result = await onReceiptBook({
        receipt_id: receiptPreview?.receipt_id,
        purchase_date: receiptPurchaseDate,
        default_storage_location: receiptStorageLocation || null,
        items: receiptRows,
      });
      setReceiptImportMessage(
        `${result.booked_count} Artikel eingelagert, ${result.skipped_count} uebersprungen.`,
      );
      setReceiptRows((current) =>
        current.map((row) => ({ ...row, book: false })),
      );
    } catch (error) {
      setReceiptImportMessage(
        error instanceof Error ? error.message : "Kassenzettel konnte nicht gebucht werden.",
      );
    } finally {
      setReceiptImportBusy(false);
    }
  }

  function receiptStatusLabel(status: ReceiptImportStatus) {
    if (status === "ready") {
      return "Bereit";
    }
    if (status === "ignored") {
      return "Ignoriert";
    }
    return "Korrektur";
  }

  const selectedProductUnitId =
    form.product_unit_id ||
    String(productUnits.find((unit) => unit.name === form.unit)?.id ?? "");
  const inventoryEditorOpen = editingItemId !== null || inventoryCreateOpen;
  const inventoryEditorIsCreate = editingItemId === null;

  return (
    <div className="inventory-page-layout">
      <section className="section wide inventory-overview">
        <div className="inventory-overview-header">
          <h2>
            Bestandsübersicht{" "}
            <span>
              {displayedInventory.length} {displayedInventory.length === 1 ? "Produkt" : "Produkte"},{" "}
              {formatCurrency(totalInventoryValue)} Gesamtwert
            </span>
          </h2>
          <div className="inventory-overview-actions">
            <button
              className="button primary"
              onClick={onCreateInventoryItem}
              type="button"
            >
              <Plus size={16} />
              Bestand hinzufügen
            </button>
          </div>
        </div>

        <div className="inventory-warning-strip">
          <div className="inventory-alert-bars">
            <div className="inventory-alert expired">
              <strong>{expiredCount}</strong>{" "}
              <span className="inventory-alert-label">{expiredCount === 1 ? "Produkt ist" : "Produkte sind"} abgelaufen</span>
            </div>
            <div className="inventory-alert overdue">
              <strong>{overdueCount}</strong>{" "}
              <span className="inventory-alert-label">{overdueCount === 1 ? "Produkt ist" : "Produkte sind"} überfällig</span>
            </div>
            <div className="inventory-alert due">
              <strong>{dueSoonCount}</strong>{" "}
              <span className="inventory-alert-label">
                {dueSoonCount === 1 ? "Produkt ist" : "Produkte sind"} innerhalb der nächsten 5 Tage fällig
              </span>
            </div>
            <div className="inventory-alert low" title="Gesamtbestand aller aktiven Lebensmittel mit Mindestbestand aus den Stammdaten">
              <strong>{lowStockCount}</strong>{" "}
              <span className="inventory-alert-label">
                {lowStockCount === 1 ? "Produkt ist" : "Produkte sind"} unter
                Mindestbestand
              </span>
            </div>
          </div>
          <div className="inventory-column-menu" ref={columnEditorRef}>
            <button
              className={`inventory-filter-toggle ${
                columnEditorOpen ? "active" : ""
              }`}
              onClick={() => setColumnEditorOpen((current) => !current)}
              title="Spalten bearbeiten"
              type="button"
            >
              <Filter size={18} />
            </button>
            {columnEditorOpen && (
              <div className="column-editor" aria-label="Spalten bearbeiten">
                <span className="column-editor-title">Spalten</span>
                <div className="column-toggle-list">
                  {inventoryColumnDefinitions.map((column) => {
                    const isVisible = visibleColumnKeys.includes(column.key);
                    return (
                      <label
                        className={`column-toggle ${
                          isVisible ? "active" : ""
                        }`}
                        key={column.key}
                      >
                        <input
                          checked={isVisible}
                          onChange={() => toggleColumn(column.key)}
                          type="checkbox"
                        />
                        {isVisible ? <Check size={14} /> : <Circle size={14} />}
                        <span>{column.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {lowStockCount > 0 && (
          <details className="inventory-minimum-stock">
            <summary>Mindestbestände aus Stammdaten ({lowStockCount})</summary>
            <ul>
              {inventoryWarnings.low_stock.map((stock) => (
                <li key={stock.food_id}>
                  <strong>{stock.name}{stock.brand ? ` (${stock.brand})` : ""}</strong>
                  <span>{formatFractionalQuantity(stock.quantity)} / {formatFractionalQuantity(stock.minimum_quantity)} {stock.unit}</span>
                  <span>Fehlen: {formatFractionalQuantity(stock.missing_quantity)} {stock.unit}</span>
                </li>
              ))}
            </ul>
          </details>
        )}

        <div className="inventory-filter-row">
          <label className="inventory-search-field">
            <Search size={18} />
            <input
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Suche"
              type="search"
              value={inventorySearch}
            />
          </label>
          <label className="inventory-select-field">
            <span>
              <Filter size={17} />
              Standort
            </span>
            <select
              onChange={(event) => setInventoryLocation(event.target.value)}
              value={inventoryLocation}
            >
              <option value="all">Alle</option>
              {locationOptions.map((location) => (
                <option key={location} value={location}>
                  {location}
                </option>
              ))}
            </select>
          </label>
          <label className="inventory-select-field">
            <span>
              <Filter size={17} />
              Produktgruppe
            </span>
            <select
              onChange={(event) => onCategoryChange(event.target.value)}
              value={inventoryCategory}
            >
              <option value="all">Alle</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>
          <label className="inventory-select-field">
            <span>
              <Filter size={17} />
              Status
            </span>
            <select
              onChange={(event) => onStatusChange(event.target.value)}
              value={inventoryStatus}
            >
              <option value="all">Alle</option>
              <option value="ok">OK</option>
              <option value="low">Niedrig</option>
              <option value="expiring">Laeuft bald ab</option>
              <option value="expired">Abgelaufen</option>
            </select>
          </label>
        </div>

        <div className="inventory-table-wrap">
          <table className="inventory-table">
            <thead>
              <tr>
                <th className="sticky-column action-column">
                  <Eye size={16} />
                </th>
                <th className="sticky-column name-column">Produkt</th>
                <th className="sticky-column storage-column">Lagerort</th>
                {visibleColumns.map((column) => (
                  <th key={column.key}>{column.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {displayedInventory.length === 0 ? (
                <tr>
                  <td colSpan={visibleColumns.length + 3}>
                    <EmptyState label="Keine Artikel vorhanden" />
                  </td>
                </tr>
              ) : (
                displayedInventory.map((item) => (
                  <tr
                    className={editingItemId === item.id ? "is-editing" : ""}
                    key={item.id}
                  >
                    <td className="sticky-column action-column">
                      <div className="inventory-action-cluster">
                        <button
                          className="stock-action decrement"
                          disabled={inventoryDecreaseBusy}
                          onClick={() => onDecrease(item)}
                          title="Menge reduzieren"
                          type="button"
                        >
                          <Minus size={15} />
                        </button>
                        <button
                          className="stock-action increment"
                          onClick={() => onIncrease(item.id)}
                          title="Menge erhoehen"
                          type="button"
                        >
                          <Plus size={15} />
                        </button>
                        <button
                          className={`stock-action edit ${
                            editingItemId === item.id ? "active" : ""
                          }`}
                          onClick={() => onEdit(item)}
                          title="Bearbeiten"
                          type="button"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="stock-action delete"
                          onClick={() => onDelete(item.id)}
                          title="Loeschen"
                          type="button"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                    <td className="sticky-column name-column">
                      <strong className="inventory-item-name">
                        <span aria-hidden="true" className="inventory-item-emoji">
                          {item.food?.emoji || item.emoji || defaultInventoryEmoji}
                        </span>
                        <span>{item.name}</span>
                      </strong>
                      <span className="muted-line">
                        {item.barcode || item.product_group?.name || item.category || ""}
                      </span>
                    </td>
                    <td className="sticky-column storage-column">
                      {item.storage_location || "-"}
                    </td>
                    {visibleColumns.map((column) => (
                      <td key={column.key}>{column.render(item, inventoryDisplayContext)}</td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="inventory-mobile-list" aria-label="Bestand als Liste">
          {displayedInventory.length === 0 ? (
            <EmptyState label="Keine Artikel vorhanden" />
          ) : (
            displayedInventory.map((item) => (
              <article
                className={`inventory-mobile-card ${
                  editingItemId === item.id ? "is-editing" : ""
                }`}
                key={`inventory-mobile-${item.id}`}
              >
                <div className="inventory-mobile-actions">
                  <button
                    className="stock-action decrement"
                    disabled={inventoryDecreaseBusy}
                    onClick={() => onDecrease(item)}
                    title="Menge reduzieren"
                    type="button"
                  >
                    <Minus size={15} />
                  </button>
                  <button
                    className="stock-action increment"
                    onClick={() => onIncrease(item.id)}
                    title="Menge erhoehen"
                    type="button"
                  >
                    <Plus size={15} />
                  </button>
                  <button
                    className={`stock-action edit ${
                      editingItemId === item.id ? "active" : ""
                    }`}
                    onClick={() => onEdit(item)}
                    title="Bearbeiten"
                    type="button"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    className="stock-action delete"
                    onClick={() => onDelete(item.id)}
                    title="Loeschen"
                    type="button"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <strong className="inventory-mobile-product">
                  <span aria-hidden="true" className="inventory-item-emoji">
                    {item.food?.emoji || item.emoji || defaultInventoryEmoji}
                  </span>
                  <span>{item.name}</span>
                </strong>
                <span className="inventory-mobile-quantity">
                  {formatFractionalQuantity(item.quantity)} {item.unit}
                </span>
              </article>
            ))
          )}
        </div>
      </section>

      {receiptImportOpen && (
        <ModalBackdrop
          onClose={() => {
            resetReceiptImport();
            setReceiptImportOpen(false);
          }}
        >
          <section className="modal-panel receipt-import-modal">
            <div className="panel-header">
              <h2>Kassenzettel einlagern</h2>
              <button
                className="icon-button"
                onClick={() => {
                  resetReceiptImport();
                  setReceiptImportOpen(false);
                }}
                title="Schliessen"
                type="button"
              >
                <X size={16} />
              </button>
            </div>

            <form className="receipt-import-form" onSubmit={submitReceiptPreview}>
              <label>
                <span>REWE-PDF</span>
                <input
                  accept="application/pdf"
                  onChange={(event: ChangeEvent<HTMLInputElement>) =>
                    setReceiptImportFile(event.target.files?.[0] ?? null)
                  }
                  type="file"
                />
              </label>
              <DateInput
                label="Einlagerungsdatum"
                onChange={setReceiptPurchaseDate}
                required
                value={receiptPurchaseDate}
              />
              <label>
                <span>Standardlagerort</span>
                <select
                  onChange={(event) =>
                    setReceiptStorageLocation(event.target.value)
                  }
                  value={receiptStorageLocation}
                >
                  <option value="">Aus Lebensmittel/Produktgruppe</option>
                  {storageLocations.map((location) => (
                    <option key={location.id} value={location.name}>
                      {location.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="button primary"
                disabled={receiptImportBusy}
                type="submit"
              >
                <Search size={16} />
                Vorschau
              </button>
            </form>

            {receiptImportMessage && (
              <div className="receipt-import-message">
                {receiptImportMessage}
              </div>
            )}

            {receiptPreview && (
              <div className="receipt-import-summary">
                <article>
                  <span>Markt</span>
                  <strong>{receiptPreview.store_name ?? "-"}</strong>
                </article>
                <article>
                  <span>Datum</span>
                  <strong>
                    {receiptPreview.receipt_date
                      ? formatDate(receiptPreview.receipt_date)
                      : "-"}
                  </strong>
                </article>
                <article>
                  <span>Summe</span>
                  <strong>
                    {receiptPreview.total === null ||
                    receiptPreview.total === undefined
                      ? "-"
                      : formatCurrency(receiptPreview.total)}
                  </strong>
                </article>
                <article>
                  <span>Korrektur</span>
                  <strong>{receiptPreview.review_count}</strong>
                </article>
              </div>
            )}

            {receiptRows.length > 0 && (
              <>
                <div className="receipt-import-table-wrap">
                  <table className="receipt-import-table">
                    <thead>
                      <tr>
                        <th>Buchen</th>
                        <th>Status</th>
                        <th>Bon</th>
                        <th>Lebensmittel</th>
                        <th>Menge</th>
                        <th>Einheit</th>
                        <th>Preis</th>
                        <th>Lagerort</th>
                      </tr>
                    </thead>
                    <tbody>
                      {receiptRows.map((row) => {
                        const previewItem = receiptPreview?.items.find(
                          (item) => item.source_index === row.source_index,
                        );
                        const status = previewItem?.status ?? "needs_review";
                        return (
                          <tr className={`receipt-row ${status}`} key={row.source_index}>
                            <td>
                              <label className="receipt-check">
                                <input
                                  checked={row.book}
                                  onChange={(event) =>
                                    updateReceiptRow(row.source_index, {
                                      book: event.target.checked,
                                    })
                                  }
                                  type="checkbox"
                                />
                                <span>{row.book ? "Ja" : "Nein"}</span>
                              </label>
                            </td>
                            <td>
                              <span className={`receipt-status ${status}`}>
                                {receiptStatusLabel(status)}
                              </span>
                              {previewItem?.review_reason && (
                                <small>{previewItem.review_reason}</small>
                              )}
                            </td>
                            <td>
                              <strong>{row.raw_name}</strong>
                              {previewItem?.suggestions.length ? (
                                <small>
                                  Vorschlag:{" "}
                                  {previewItem.suggestions
                                    .slice(0, 2)
                                    .map((suggestion) => suggestion.food.name)
                                    .join(", ")}
                                </small>
                              ) : null}
                            </td>
                            <td>
                              <select
                                onChange={(event) =>
                                  selectReceiptFood(
                                    row.source_index,
                                    event.target.value,
                                  )
                                }
                                value={row.food_id ?? ""}
                              >
                                <option value="">Neu / manuell</option>
                                {foods.map((food) => (
                                  <option key={food.id} value={food.id}>
                                    {formatFoodSuggestionLabel(food)}
                                  </option>
                                ))}
                              </select>
                              <input
                                onChange={(event) =>
                                  updateReceiptRow(row.source_index, {
                                    name: event.target.value,
                                  })
                                }
                                type="text"
                                value={row.name}
                              />
                            </td>
                            <td>
                              <input
                                inputMode="decimal"
                                onChange={(event) =>
                                  updateReceiptRow(row.source_index, {
                                    quantity: event.target.value,
                                  })
                                }
                                type="text"
                                value={String(row.quantity)}
                              />
                            </td>
                            <td>
                              <input
                                onChange={(event) =>
                                  updateReceiptRow(row.source_index, {
                                    unit: event.target.value,
                                  })
                                }
                                type="text"
                                value={row.unit}
                              />
                            </td>
                            <td>
                              <input
                                inputMode="decimal"
                                onChange={(event) =>
                                  updateReceiptRow(row.source_index, {
                                    unit_price: event.target.value,
                                  })
                                }
                                type="text"
                                value={String(row.unit_price ?? "")}
                              />
                              {row.total_price !== null &&
                                row.total_price !== undefined &&
                                row.total_price !== "" && (
                                  <small>Bon: {row.total_price} EUR</small>
                                )}
                            </td>
                            <td>
                              <select
                                onChange={(event) =>
                                  updateReceiptRow(row.source_index, {
                                    storage_location: event.target.value,
                                  })
                                }
                                value={row.storage_location ?? ""}
                              >
                                <option value="">Standard</option>
                                {storageLocations.map((location) => (
                                  <option key={location.id} value={location.name}>
                                    {location.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="form-actions receipt-import-actions">
                  <button
                    className="button primary"
                    disabled={
                      receiptImportBusy || receiptRows.every((row) => !row.book)
                    }
                    onClick={() => void submitReceiptBooking()}
                    type="button"
                  >
                    <CheckCircle2 size={16} />
                    Bestand buchen
                  </button>
                  <button
                    className="button secondary"
                    onClick={resetReceiptImport}
                    type="button"
                  >
                    <RefreshCw size={16} />
                    Zuruecksetzen
                  </button>
                </div>
              </>
            )}
          </section>
        </ModalBackdrop>
      )}

      {inventoryEditorOpen && (
        <ModalBackdrop onClose={onCancelEdit}>
          <section className="modal-panel inventory-edit-modal" data-search-scroll>
            <Panel
              title={
                inventoryEditorIsCreate
                  ? "Lebensmittel einlagern"
                  : "Bestand bearbeiten"
              }
            >
          <form className="form-grid" onSubmit={onSubmit}>
            {inventoryError && (
              <div className="notice error" role="alert">
                <AlertTriangle size={18} />
                <span>{inventoryError}</span>
              </div>
            )}
            <FoodSearchField
              foods={foods}
              onChange={searchInventoryFood}
              onSelect={selectInventoryFood}
              required
              selectedFoodId={form.food_id}
              value={form.food_query}
            />
            {selectedInventoryFood && (
              <>
                <div className="shopping-inventory-summary">
                  <span>Bestandseinheit</span>
                  <strong>{selectedInventoryFoodUnit}</strong>
                  <span>Umrechnung</span>
                  <strong>
                    {useOriginalInventoryConversion
                      ? formatServingConversion(originalInventoryItem.unit, originalInventoryItem)
                      : formatServingConversion(selectedInventoryFoodUnit, selectedInventoryFood)}
                  </strong>
                </div>
                {selectedInventoryFood.brand && (
                  <div className="shopping-inventory-summary">
                    <span>Marke</span>
                    <strong>{selectedInventoryFood.brand}</strong>
                  </div>
                )}
              </>
            )}
            {!selectedInventoryFood && originalInventoryItem && (
              <div className="shopping-inventory-summary">
                <span>Umrechnung</span>
                <strong>{formatServingConversion(originalInventoryItem.unit, originalInventoryItem)}</strong>
              </div>
            )}
            {!selectedInventoryFood && !originalInventoryItem && (
              <div className="shopping-inventory-summary">
                <span>Umrechnung</span>
                <strong>—</strong>
              </div>
            )}
            {!inventoryEditorIsCreate && (
              <div className="field-with-action">
                <label>
                  <span>Produktgruppe (optional)</span>
                  <select
                    onChange={(event) => selectProductGroup(event.target.value)}
                    value={form.product_group_id}
                  >
                    <option value="">Keine Produktgruppe</option>
                    {productGroups.map((group) => (
                      <option key={group.id} value={group.id}>
                        {group.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="button secondary field-action"
                  onClick={() => setProductGroupUiOpen(true)}
                  type="button"
                >
                  <Plus size={16} />
                  Gruppe
                </button>
              </div>
            )}
            <FractionNumberInput
              allowNegative={!inventoryEditorIsCreate}
              label="Menge"
              onChange={(quantity) => onFormChange({ ...form, quantity })}
              value={form.quantity}
            />
            <div className="field-with-action">
              <label>
                <span>Einheit</span>
                <select
                  disabled={inventoryEditorIsCreate && !selectedInventoryFood}
                  onChange={(event) => selectProductUnit(event.target.value)}
                  required
                  value={selectedInventoryFood ? selectedFoodInventoryUnit : inventoryEditorIsCreate ? "" : selectedProductUnitId}
                >
                  <option value="">{inventoryEditorIsCreate && !selectedInventoryFood ? "Zuerst Lebensmittel auswählen" : "Einheit auswaehlen"}</option>
                  {selectedInventoryFood ? foodInventoryUnitOptions.map(({ value, label }) => (
                    <option key={value} value={value}>{label}</option>
                  )) : !inventoryEditorIsCreate && productUnits.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name}
                    </option>
                  ))}
                </select>
              </label>
              {!inventoryEditorIsCreate && !selectedInventoryFood && (
                <button
                  className="button secondary field-action"
                  onClick={() => setProductUnitUiOpen(true)}
                  type="button"
                >
                  <Plus size={16} />
                  Einheit
                </button>
              )}
            </div>
            {selectedInventoryFood ? (
              <div className="shopping-inventory-summary">
                <span>Mindestbestand</span>
                <strong>{formatFractionalQuantity(selectedInventoryFood.minimum_quantity)} {selectedInventoryFoodUnit}</strong>
              </div>
            ) : !inventoryEditorIsCreate && (
              <FractionNumberInput
                label="Minimumstand (optional)"
                onChange={(minimum_quantity) =>
                  onFormChange({ ...form, minimum_quantity })
                }
                value={form.minimum_quantity}
              />
            )}
            <label>
              <span>Lagerort</span>
              <select
                onChange={(event) =>
                  onFormChange({ ...form, storage_location: event.target.value })
                }
                value={form.storage_location}
              >
                <option value="">Kein Lagerort</option>
                {storageLocationSelectOptions.map((location) => (
                  <option key={location} value={location}>
                    {location}
                  </option>
                ))}
              </select>
            </label>
            {!inventoryEditorIsCreate && (
              <TextInput
                label="Barcode (optional)"
                onChange={(barcode) => onFormChange({ ...form, barcode })}
                value={form.barcode}
              />
            )}
            <DateInput
              label="Einlagerungsdatum"
              onChange={(purchase_date) =>
                onFormChange({ ...form, purchase_date })
              }
              required
              value={form.purchase_date}
            />
            <NumberInput
              label="Haltbarkeit bis Ablauf (Tage)"
              min="0"
              onChange={(expiry_days) => onFormChange({ ...form, expiry_days })}
              required
              step="1"
              value={form.expiry_days}
            />
            <NumberInput
              label={`Preis pro ${form.unit || "Einheit"} (optional)`}
              step="any"
              onChange={(price) => onFormChange({ ...form, price })}
              value={form.price}
            />
            <div className="shopping-inventory-summary">
              <span>Kalorien / 100 g</span>
              <strong>{inventoryNutrition ? `${formatNumber(inventoryNutrition.calories_per_100g, 0)} kcal` : "—"}</strong>
              <span>Protein / 100 g</span>
              <strong>{inventoryNutrition ? `${formatNumber(inventoryNutrition.protein_per_100g)} g` : "—"}</strong>
              <span>Fett / 100 g</span>
              <strong>{inventoryNutrition ? `${formatNumber(inventoryNutrition.fat_per_100g)} g` : "—"}</strong>
              <span>Kohlenhydrate / 100 g</span>
              <strong>{inventoryNutrition ? `${formatNumber(inventoryNutrition.carbs_per_100g)} g` : "—"}</strong>
            </div>
            <div className="form-actions">
              <button
                className="button primary"
                disabled={form.food_id === ""}
                type="submit"
              >
                {inventoryEditorIsCreate ? (
                  <Plus size={16} />
                ) : (
                  <Pencil size={16} />
                )}
                {inventoryEditorIsCreate ? "Einlagern" : "Speichern"}
              </button>
              <button
                className="button secondary"
                onClick={onCancelEdit}
                type="button"
              >
                <X size={16} />
                Abbrechen
              </button>
            </div>
          </form>
            </Panel>

        {productGroupUiOpen && (
          <ModalBackdrop onClose={() => setProductGroupUiOpen(false)}>
            <section className="modal-panel">
              <div className="panel-header">
                <h2>Produktgruppe anlegen</h2>
                <button
                  className="icon-button"
                  onClick={() => setProductGroupUiOpen(false)}
                  title="Schliessen"
                  type="button"
                >
                  <X size={16} />
                </button>
              </div>
              <form className="form-grid" onSubmit={submitProductGroupAndClose}>
                <TextInput
                  label="Produktgruppenname"
                  onChange={(name) =>
                    onGroupFormChange({ ...productGroupForm, name })
                  }
                  required
                  value={productGroupForm.name}
                />
                <NumberInput
                  label="Einkaufspriorität (höhere Werte zuerst)"
                  min="0"
                  onChange={(priority) => onGroupFormChange({ ...productGroupForm, priority })}
                  step="1"
                  value={productGroupForm.priority}
                />
                <NumberInput
                  label="Standardhaltbarkeit (Tage)"
                  min="0"
                  onChange={(default_expiry_days) =>
                    onGroupFormChange({
                      ...productGroupForm,
                      default_expiry_days,
                    })
                  }
                  step="1"
                  value={productGroupForm.default_expiry_days}
                />
                <TextInput
                  label="Standardlagerort"
                  onChange={(default_storage_location) =>
                    onGroupFormChange({
                      ...productGroupForm,
                      default_storage_location,
                    })
                  }
                  value={productGroupForm.default_storage_location}
                />
                <div className="form-actions">
                  <button className="button primary" type="submit">
                    <Plus size={16} />
                    Anlegen
                  </button>
                  <button
                    className="button secondary"
                    onClick={() => setProductGroupUiOpen(false)}
                    type="button"
                  >
                    <X size={16} />
                    Abbrechen
                  </button>
                </div>
              </form>
              <div className="product-group-list">
                {productGroups.length === 0 ? (
                  <EmptyState label="Keine Produktgruppen vorhanden" />
                ) : (
                  productGroups.map((group) => (
                    <div className="product-group-row" key={group.id}>
                      <div>
                        <strong>{group.name}</strong>
                        <span className="muted-line">
                          {[
                            group.default_storage_location,
                            group.default_expiry_days === null ||
                            group.default_expiry_days === undefined
                              ? null
                              : `${formatNumber(group.default_expiry_days, 0)} Tage`,
                          ]
                            .filter((value) => value && value !== "-")
                            .join(" | ") || "-"}
                        </span>
                      </div>
                      <button
                        className="icon-button danger"
                        onClick={() => onGroupDelete(group.id)}
                        title="Produktgruppe loeschen"
                        type="button"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          </ModalBackdrop>
        )}

        {productUnitUiOpen && (
          <ModalBackdrop onClose={() => setProductUnitUiOpen(false)}>
            <section className="modal-panel">
              <div className="panel-header">
                <h2>Einheit anlegen</h2>
                <button
                  className="icon-button"
                  onClick={() => setProductUnitUiOpen(false)}
                  title="Schliessen"
                  type="button"
                >
                  <X size={16} />
                </button>
              </div>
              <form className="form-grid" onSubmit={submitProductUnitAndClose}>
                {inventoryError && <div className="notice error" role="alert">{inventoryError}</div>}
                <ProductUnitFields form={productUnitForm} onChange={onUnitFormChange} productUnits={productUnits} />
                <div className="form-actions">
                  <button className="button primary" type="submit">
                    <Plus size={16} />
                    Anlegen
                  </button>
                  <button
                    className="button secondary"
                    onClick={() => setProductUnitUiOpen(false)}
                    type="button"
                  >
                    <X size={16} />
                    Abbrechen
                  </button>
                </div>
              </form>
              <div className="product-group-list">
                {productUnits.length === 0 ? (
                  <EmptyState label="Keine Einheiten vorhanden" />
                ) : (
                  productUnits.map((unit) => (
                    <div className="product-group-row" key={unit.id}>
                      <div>
                        <strong>{unit.name}</strong>
                      </div>
                      <button
                        className="icon-button danger"
                        onClick={() => onUnitDelete(unit.id)}
                        title="Einheit loeschen"
                        type="button"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          </ModalBackdrop>
        )}
          </section>
        </ModalBackdrop>
      )}
    </div>
  );
}

const masterDataTabs: Array<{ id: MasterDataTab; label: string }> = [
  { id: "foods", label: "Lebensmittel" },
  { id: "recipes", label: "Rezepte" },
  { id: "locations", label: "Standorte" },
  { id: "units", label: "Mengeneinheiten" },
  { id: "groups", label: "Produktgruppen" },
  { id: "exercises", label: "Übungen" },
  { id: "training", label: "Trainingspläne" },
];

function MasterDataPanel({
  onCreateFoodFromBarcode,
  foodError,
  activeTab,
  editingFoodId,
  editingProductGroupId,
  editingProductUnitId,
  editingStorageLocationId,
  foodForm,
  foods,
  onCancelEditingFood,
  onCancelEditingProductGroup,
  onCancelEditingProductUnit,
  onCancelEditingStorageLocation,
  onDeleteFood,
  onDeleteProductGroup,
  onDeleteProductUnit,
  onDeleteStorageLocation,
  onEditFood,
  onEditProductGroup,
  onEditProductUnit,
  onEditStorageLocation,
  onFoodFormChange,
  onFoodSubmit,
  onProductGroupFormChange,
  onProductGroupSubmit,
  onProductUnitFormChange,
  onProductUnitSubmit,
  onStoreFood,
  onStorageLocationFormChange,
  onStorageLocationSubmit,
  onTabChange,
  productGroupForm,
  productGroups,
  productUnitForm,
  productUnits,
  showTabs = true,
  storageLocationForm,
  storageLocations,
}: {
  activeTab: MasterDataTab;
  onCreateFoodFromBarcode: (barcode: string) => Promise<Food>;
  editingFoodId: number | null;
  editingProductGroupId: number | null;
  editingProductUnitId: number | null;
  editingStorageLocationId: number | null;
  foodError?: string | null;
  foodForm: FoodForm;
  foods: Food[];
  onCancelEditingFood: () => void;
  onCancelEditingProductGroup: () => void;
  onCancelEditingProductUnit: () => void;
  onCancelEditingStorageLocation: () => void;
  onDeleteFood: (id: number) => void;
  onDeleteProductGroup: (id: number) => void;
  onDeleteProductUnit: (id: number) => void;
  onDeleteStorageLocation: (id: number) => void;
  onEditFood: (food: Food) => void;
  onEditProductGroup: (group: ProductGroup) => void;
  onEditProductUnit: (unit: ProductUnit) => void;
  onEditStorageLocation: (location: StorageLocation) => void;
  onFoodFormChange: (value: FoodForm) => void;
  onFoodSubmit: (event: FormEvent) => Promise<boolean>;
  onProductGroupFormChange: (value: ProductGroupForm) => void;
  onProductGroupSubmit: (event: FormEvent) => Promise<boolean>;
  onProductUnitFormChange: (value: ProductUnitForm) => void;
  onProductUnitSubmit: (event: FormEvent) => Promise<boolean>;
  onStoreFood: (food: Food) => void;
  onStorageLocationFormChange: (value: StorageLocationForm) => void;
  onStorageLocationSubmit: (event: FormEvent) => Promise<void> | void;
  onTabChange?: (tab: MasterDataTab) => void;
  productGroupForm: ProductGroupForm;
  productGroups: ProductGroup[];
  productUnitForm: ProductUnitForm;
  productUnits: ProductUnit[];
  showTabs?: boolean;
  storageLocationForm: StorageLocationForm;
  storageLocations: StorageLocation[];
}) {
  const [foodEditorOpen, setFoodEditorOpen] = useState(false);
  const [foodBarcodeCreateMode, setFoodBarcodeCreateMode] = useState(false);
  const [foodSearch, setFoodSearch] = useState("");
  const [foodProductGroupFilter, setFoodProductGroupFilter] = useState("all");
  const [foodStorageLocationFilter, setFoodStorageLocationFilter] =
    useState("all");
  const [locationEditorOpen, setLocationEditorOpen] = useState(false);
  const [productGroupEditorOpen, setProductGroupEditorOpen] = useState(false);
  const [productUnitEditorOpen, setProductUnitEditorOpen] = useState(false);
  const [foodBarcodePanelOpen, setFoodBarcodePanelOpen] = useState(false);
  const [foodBarcodeInput, setFoodBarcodeInput] = useState("");
  const [foodBarcodeBusy, setFoodBarcodeBusy] = useState(false);
  const [foodBarcodeStatus, setFoodBarcodeStatus] = useState("");
  const [foodCameraError, setFoodCameraError] = useState("");
  const [foodScannerActive, setFoodScannerActive] = useState(false);
  const foodBarcodeVideoRef = useRef<HTMLVideoElement | null>(null);
  const foodBarcodeStreamRef = useRef<MediaStream | null>(null);
  const foodBarcodeScanLoopRef = useRef<number | null>(null);
  const foodBarcodeScannerRunningRef = useRef(false);
  const foodBarcodeRequestRef = useRef(0);
  const productGroupById = useMemo(
    () => new Map(productGroups.map((group) => [group.id, group])),
    [productGroups],
  );
  const productUnitById = useMemo(
    () => new Map(productUnits.map((unit) => [unit.id, unit])),
    [productUnits],
  );
  const servingUnitOptions = unitOptionsWithCurrent(
    configuredUnitNames(productUnits).filter((unit) => unitQuantityToGrams(1, unit) !== null),
    foodForm.serving_unit,
    editingFoodId !== null,
  );
  const selectedServingUnit = servingUnitOptions.some((option) => option.value === foodForm.serving_unit)
    ? foodForm.serving_unit
    : "";
  const selectedFoodProductUnitName =
    foodForm.product_unit_id
      ? productUnitById.get(toNumber(foodForm.product_unit_id))?.name ?? "Einheit"
      : "Einheit";
  const foodStorageLocationOptions = useMemo(
    () =>
      Array.from(
        new Set(
          [
            ...storageLocations.map((location) => location.name),
            ...productGroups
              .map((group) => group.default_storage_location)
              .filter((location): location is string => Boolean(location)),
            ...foods
              .map((food) => food.storage_location)
              .filter((location): location is string => Boolean(location)),
            foodForm.storage_location,
          ].filter((location): location is string => Boolean(location)),
        ),
      ).sort((left, right) => left.localeCompare(right, "de")),
    [foodForm.storage_location, foods, productGroups, storageLocations],
  );

  function getFoodProductGroup(food: Food) {
    return food.product_group_id
      ? productGroupById.get(food.product_group_id) ?? null
      : null;
  }

  function getFoodStorageLocation(food: Food) {
    const group = getFoodProductGroup(food);
    return (
      food.storage_location?.trim() ||
      group?.default_storage_location?.trim() ||
      "Ohne Lagerort"
    );
  }

  function getFoodUnitName(food: Food) {
    return food.product_unit_id
      ? productUnitById.get(food.product_unit_id)?.name ?? food.serving_unit
      : food.serving_unit;
  }

  function selectFoodProductGroup(productGroupId: string) {
    const productGroup = productGroups.find(
      (group) => String(group.id) === productGroupId,
    );
    onFoodFormChange({
      ...foodForm,
      category: productGroup?.name ?? foodForm.category,
      product_group_id: productGroupId,
      storage_location:
        foodForm.storage_location ||
        productGroup?.default_storage_location ||
        "",
      expiry_days: toFormValue(productGroup?.default_expiry_days),
    });
  }

  function selectFoodProductUnit(productUnitId: string) {
    const productUnit = productUnits.find(
      (unit) => String(unit.id) === productUnitId,
    );
    const conversion = defaultConversionForProductUnit(
      productUnit ?? { name: selectedFoodProductUnitName },
      foodForm.serving_size,
      foodForm.serving_unit,
    );
    onFoodFormChange({
      ...foodForm,
      product_unit_id: productUnitId,
      ...conversion,
    });
  }

  function addFoodConversion() {
    onFoodFormChange({
      ...foodForm,
      conversions: [...foodForm.conversions, { source_unit: "", quantity: "1", unit: "" }],
    });
  }

  function updateFoodConversion(
    index: number,
    patch: Partial<FoodConversionForm>,
  ) {
    onFoodFormChange({
      ...foodForm,
      conversions: foodForm.conversions.map((conversion, currentIndex) =>
        currentIndex === index ? { ...conversion, ...patch } : conversion,
      ),
    });
  }

  function removeFoodConversion(index: number) {
    onFoodFormChange({
      ...foodForm,
      conversions: foodForm.conversions.filter(
        (_conversion, currentIndex) => currentIndex !== index,
      ),
    });
  }

  function foodBarcodeDetector() {
    return (
      globalThis as typeof globalThis & {
        BarcodeDetector?: BarcodeDetectorConstructor;
      }
    ).BarcodeDetector;
  }

  function stopFoodBarcodeScanner() {
    foodBarcodeScannerRunningRef.current = false;
    if (foodBarcodeScanLoopRef.current !== null) {
      cancelAnimationFrame(foodBarcodeScanLoopRef.current);
      foodBarcodeScanLoopRef.current = null;
    }
    foodBarcodeStreamRef.current?.getTracks().forEach((track) => track.stop());
    foodBarcodeStreamRef.current = null;
    setFoodScannerActive(false);
  }

  function resetFoodBarcodePanel() {
    foodBarcodeRequestRef.current += 1;
    setFoodBarcodeBusy(false);
    setFoodBarcodeCreateMode(false);
    stopFoodBarcodeScanner();
    setFoodBarcodePanelOpen(false);
    setFoodBarcodeInput("");
    setFoodBarcodeStatus("");
    setFoodCameraError("");
  }

  function closeFoodEditor() {
    resetFoodBarcodePanel();
    setFoodEditorOpen(false);
  }

  function cancelFoodEditor() {
    onCancelEditingFood();
    closeFoodEditor();
  }

  function applyFoodBarcodePreview(result: FoodBarcodePreview) {
    onFoodFormChange({
      ...foodForm,
      name: result.name || foodForm.name,
      brand: result.brand ?? foodForm.brand,
      barcodes: addFoodBarcode(foodForm.barcodes, result.barcode),
      calories_per_100g: toFormValue(result.calories_per_100g),
      protein_per_100g: toFormValue(result.protein_per_100g),
      fat_per_100g: toFormValue(result.fat_per_100g),
      carbs_per_100g: toFormValue(result.carbs_per_100g),
      fiber_per_100g: toFormValue(result.fiber_per_100g ?? 0),
      sugar_per_100g: toFormValue(result.sugar_per_100g ?? 0),
      caffeine_mg_per_100g: toFormValue(result.caffeine_mg_per_100g),
    });
    setFoodBarcodeInput(result.barcode);
    setFoodBarcodeStatus(`${result.name} gefunden und ins Formular uebernommen.`);
    setFoodCameraError("");
  }

  async function lookupFoodBarcode(code: string) {
    if (foodBarcodeBusy) return;
    const normalizedBarcode = normalizeBarcodes([code])[0] ?? "";
    if (!/^[0-9]{8,128}$/.test(normalizedBarcode)) {
      setFoodBarcodeStatus("Bitte einen gueltigen EAN-Code eingeben.");
      return;
    }

    if (!foodBarcodeCreateMode && editingFoodId !== null) {
      const barcodes = addFoodBarcode(foodForm.barcodes, normalizedBarcode);
      if (barcodes.length > 100) {
        setFoodBarcodeStatus("Pro Produkt sind maximal 100 EAN-Codes möglich.");
        return;
      }
      onFoodFormChange({ ...foodForm, barcodes });
      setFoodCameraError("");
      setFoodBarcodeStatus("EAN zum Produkt hinzugefuegt. Zum Uebernehmen bitte speichern.");
      return;
    }

    const requestId = ++foodBarcodeRequestRef.current;
    try {
      setFoodBarcodeBusy(true);
      setFoodBarcodeStatus("EAN wird gesucht...");
      if (foodBarcodeCreateMode) {
        const food = await onCreateFoodFromBarcode(normalizedBarcode);
        if (requestId !== foodBarcodeRequestRef.current) return;
        onEditFood(food);
        setFoodBarcodeCreateMode(false);
        setFoodBarcodePanelOpen(false);
        setFoodSearch("");
        setFoodProductGroupFilter("all");
        setFoodStorageLocationFilter("all");
        setFoodBarcodeStatus(`${food.name} ist in den Stammdaten gespeichert. Angaben prüfen und bei Bedarf ergänzen.`);
        setFoodCameraError("");
        return;
      }
      const result = await previewFoodByBarcode(normalizedBarcode);
      if (requestId !== foodBarcodeRequestRef.current) return;
      applyFoodBarcodePreview(result);
    } catch (error) {
      if (requestId !== foodBarcodeRequestRef.current) return;
      setFoodBarcodeStatus(
        error instanceof Error
          ? error.message
          : "EAN konnte nicht gefunden werden.",
      );
    } finally {
      if (requestId === foodBarcodeRequestRef.current) setFoodBarcodeBusy(false);
    }
  }

  async function startFoodBarcodeScanner() {
    const Detector = foodBarcodeDetector();
    if (!Detector) {
      setFoodCameraError(
        "Kamera-Scan wird von diesem Browser nicht unterstuetzt. EAN manuell eingeben.",
      );
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setFoodCameraError("Keine Kamera-Schnittstelle verfuegbar.");
      return;
    }

    try {
      setFoodCameraError("");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      foodBarcodeStreamRef.current = stream;
      if (foodBarcodeVideoRef.current) {
        foodBarcodeVideoRef.current.srcObject = stream;
        await foodBarcodeVideoRef.current.play();
      }
      const detector = new Detector({
        formats: ["ean_13", "ean_8", "upc_a", "upc_e"],
      });
      foodBarcodeScannerRunningRef.current = true;
      setFoodScannerActive(true);

      const scanFrame = async () => {
        if (!foodBarcodeScannerRunningRef.current || !foodBarcodeVideoRef.current) {
          return;
        }
        try {
          const codes = await detector.detect(foodBarcodeVideoRef.current);
          const rawValue = codes[0]?.rawValue;
          if (rawValue) {
            stopFoodBarcodeScanner();
            setFoodBarcodeInput(rawValue);
            await lookupFoodBarcode(rawValue);
            return;
          }
        } catch {
          setFoodCameraError("Barcode konnte im Kamerabild nicht gelesen werden.");
        }
        foodBarcodeScanLoopRef.current = requestAnimationFrame(scanFrame);
      };

      foodBarcodeScanLoopRef.current = requestAnimationFrame(scanFrame);
    } catch {
      setFoodCameraError("Kamera konnte nicht gestartet werden.");
      stopFoodBarcodeScanner();
    }
  }

  useEffect(() => () => {
    foodBarcodeRequestRef.current += 1;
    stopFoodBarcodeScanner();
  }, []);

  const filteredFoods = useMemo(() => {
    const searchTerm = foodSearch.trim().toLowerCase();
    return foods.filter((food) => {
      const group = getFoodProductGroup(food);
      const storageLocation = getFoodStorageLocation(food);
      const unitName = getFoodUnitName(food);
      const matchesSearch =
        searchTerm === "" ||
        [
          food.name,
          food.brand,
          food.category,
          ...foodBarcodes(food),
          group?.name,
          storageLocation,
          unitName,
        ]
          .filter(Boolean)
          .some((value) => value?.toLowerCase().includes(searchTerm));
      const matchesGroup =
        foodProductGroupFilter === "all" ||
        String(food.product_group_id ?? "") === foodProductGroupFilter;
      const matchesLocation =
        foodStorageLocationFilter === "all" ||
        storageLocation === foodStorageLocationFilter;

      return matchesSearch && matchesGroup && matchesLocation;
    });
  }, [
    foodProductGroupFilter,
    foodSearch,
    foodStorageLocationFilter,
    foods,
    productGroupById,
    productUnitById,
  ]);

  const groupedFoods = useMemo(() => {
    const groups = new Map<string, Food[]>();
    for (const food of filteredFoods) {
      const storageLocation = getFoodStorageLocation(food);
      groups.set(storageLocation, [...(groups.get(storageLocation) ?? []), food]);
    }

    return Array.from(groups.entries())
      .sort(([left], [right]) => left.localeCompare(right, "de"))
      .map(([storageLocation, groupFoods]) => ({
        foods: groupFoods.sort((left, right) =>
          left.name.localeCompare(right.name, "de"),
        ),
        storageLocation,
      }));
  }, [filteredFoods, productGroupById]);

  return (
    <div className="master-data-panel">
      {showTabs && (
        <div className="master-data-tabs" role="tablist">
          {masterDataTabs.map((tab) => (
            <button
              className={`master-data-tab ${activeTab === tab.id ? "active" : ""}`}
              key={tab.id}
              onClick={() => onTabChange?.(tab.id)}
              role="tab"
              type="button"
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {activeTab === "foods" && (
        <section className="food-master-view">
          <div className="food-master-header">
            <h3>Produkte</h3>
            <div className="food-master-actions">
            <button
              className="button secondary"
              onClick={() => {
                onCancelEditingFood();
                resetFoodBarcodePanel();
                setFoodBarcodeCreateMode(true);
                setFoodBarcodePanelOpen(true);
                setFoodEditorOpen(true);
              }}
              type="button"
            >
              <ScanBarcode size={16} />
              Aus EAN erstellen
            </button>
            <button
              className="button primary food-add-button"
              onClick={() => {
                onCancelEditingFood();
                resetFoodBarcodePanel();
                setFoodEditorOpen(true);
              }}
              type="button"
            >
              Hinzufügen
            </button>
            </div>
          </div>

          <div className="food-master-filter-row">
            <label className="food-search-field">
              <Search size={18} />
              <input
                onChange={(event) => setFoodSearch(event.target.value)}
                placeholder="Suche"
                type="search"
                value={foodSearch}
              />
            </label>
            <label className="food-select-field">
              <span>
                <Filter size={17} />
                Produktgruppe
              </span>
              <select
                onChange={(event) =>
                  setFoodProductGroupFilter(event.target.value)
                }
                value={foodProductGroupFilter}
              >
                <option value="all">Alle</option>
                {productGroups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="food-select-field">
              <span>
                <Filter size={17} />
                Lagerort
              </span>
              <select
                onChange={(event) =>
                  setFoodStorageLocationFilter(event.target.value)
                }
                value={foodStorageLocationFilter}
              >
                <option value="all">Alle</option>
                {foodStorageLocationOptions.map((location) => (
                  <option key={location} value={location}>
                    {location}
                  </option>
                ))}
                <option value="Ohne Lagerort">Ohne Lagerort</option>
              </select>
            </label>
          </div>

          <div className="food-table-wrap">
            <table className="food-master-table">
              <thead>
                <tr>
                  <th className="food-action-heading">
                    <Eye size={16} />
                  </th>
                  <th>Name</th>
                  <th>Lagerort</th>
                  <th>Mindestbestand</th>
                  <th>Umrechnung</th>
                  <th>Produktgruppe</th>
                  <th>Marke</th>
                </tr>
              </thead>
              <tbody>
                {groupedFoods.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      <EmptyState label="Keine Lebensmittel vorhanden" />
                    </td>
                  </tr>
                ) : (
                  groupedFoods.map((group) => [
                    <tr
                      className="food-location-group-row"
                      key={`${group.storageLocation}-heading`}
                    >
                      <td colSpan={7}>{group.storageLocation}</td>
                    </tr>,
                    ...group.foods.map((food) => {
                      const productGroup = getFoodProductGroup(food);
                      const storageLocation = getFoodStorageLocation(food);
                      return (
                        <tr key={food.id}>
                          <td className="food-actions-cell">
                            <button
                              className="food-action-button store"
                              onClick={() => onStoreFood(food)}
                              title="Lebensmittel einlagern"
                              type="button"
                            >
                              <Plus size={16} />
                            </button>
                            <button
                              className="food-action-button edit"
                              onClick={() => {
                                onEditFood(food);
                                resetFoodBarcodePanel();
                                setFoodEditorOpen(true);
                              }}
                              title="Lebensmittel bearbeiten"
                              type="button"
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              className="food-action-button delete"
                              onClick={() => onDeleteFood(food.id)}
                              title="Lebensmittel löschen"
                              type="button"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                          <td>
                            <span className="food-name-with-emoji">
                              <span aria-hidden="true">{food.emoji || defaultFoodEmoji}</span>
                              <span>{food.name}</span>
                            </span>
                          </td>
                          <td>{storageLocation}</td>
                          <td>{formatFractionalQuantity(food.minimum_quantity ?? 0)}</td>
                          <td>{formatPrimaryServingConversion(getFoodUnitName(food), food)}</td>
                          <td>{productGroup?.name ?? food.category ?? "-"}</td>
                          <td>{food.brand ?? "-"}</td>
                        </tr>
                      );
                    }),
                  ])
                )}
              </tbody>
            </table>
          </div>

          {foodEditorOpen && (
            <ModalBackdrop className="modal-backdrop food-editor-backdrop" onClose={cancelFoodEditor}>
              <section className="modal-panel food-editor-modal">
                <div className="panel-header">
                  <h2>
                    {foodBarcodeCreateMode ? "Lebensmittel aus EAN erstellen" : editingFoodId === null
                      ? "Lebensmittel hinzufügen"
                      : "Lebensmittel bearbeiten"}
                  </h2>
                  <button
                    className="icon-button"
                    onClick={cancelFoodEditor}
                    title="Schliessen"
                    type="button"
                  >
                    <X size={16} />
                  </button>
                </div>
                <form
                  className="master-data-form"
                  onSubmit={(event) => {
                    if (foodBarcodeCreateMode) {
                      event.preventDefault();
                      void lookupFoodBarcode(foodBarcodeInput);
                      return;
                    }
                    void onFoodSubmit(event).then((saved) => {
                      if (saved) {
                        closeFoodEditor();
                      }
                    });
                  }}
                >
                  {foodError && (
                    <div className="notice error" role="alert">
                      <AlertTriangle size={18} />
                      <span>{foodError}</span>
                    </div>
                  )}
                  {!foodBarcodeCreateMode && <div className="food-barcode-tools">
                    <button
                      className={`button secondary ${
                        foodBarcodePanelOpen ? "active" : ""
                      }`}
                      onClick={() => {
                        if (foodBarcodePanelOpen) {
                          resetFoodBarcodePanel();
                        } else {
                          setFoodBarcodePanelOpen(true);
                          setFoodBarcodeStatus("");
                          setFoodCameraError("");
                        }
                      }}
                      type="button"
                    >
                      <ScanBarcode size={16} />
                      EAN scannen
                    </button>
                    {foodBarcodeStatus && (
                      <span className="food-barcode-inline-status">
                        {foodBarcodeStatus}
                      </span>
                    )}
                  </div>}
                  {foodBarcodePanelOpen && (
                    <div className="nutrition-barcode-panel food-barcode-panel">
                      <div className="nutrition-barcode-panel-head">
                        <div>
                          <strong>{foodBarcodeCreateMode ? "EAN eingeben oder scannen" : editingFoodId === null ? "EAN importieren" : "EAN hinzufügen"}</strong>
                          <span>{foodBarcodeCreateMode ? "Neue Lebensmittel werden direkt gespeichert. Vorhandene Produkte werden geöffnet." : editingFoodId === null ? "Name, Marke und Nährwerte übernehmen" : "Weiteren Code diesem Produkt zuordnen"}</span>
                        </div>
                        {!foodBarcodeCreateMode && <button
                          className="icon-button compact"
                          onClick={resetFoodBarcodePanel}
                          title="EAN-Import schliessen"
                          type="button"
                        >
                          <X size={15} />
                        </button>}
                      </div>
                      <div className="nutrition-camera-frame">
                        <video
                          muted
                          playsInline
                          ref={foodBarcodeVideoRef}
                        />
                        {!foodScannerActive && (
                          <button
                            className="button secondary"
                            disabled={foodBarcodeBusy}
                            onClick={() => void startFoodBarcodeScanner()}
                            type="button"
                          >
                            <Camera size={16} />
                            Kamera starten
                          </button>
                        )}
                        {foodScannerActive && (
                          <button
                            className="button secondary"
                            onClick={stopFoodBarcodeScanner}
                            type="button"
                          >
                            <X size={16} />
                            Kamera stoppen
                          </button>
                        )}
                      </div>
                      <div className="nutrition-barcode-form food-barcode-form">
                        <label>
                          <span>EAN-Code</span>
                          <input
                            autoFocus={foodBarcodeCreateMode}
                            disabled={foodBarcodeBusy}
                            inputMode="numeric"
                            maxLength={128}
                            onChange={(event) =>
                              setFoodBarcodeInput(event.target.value)
                            }
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                event.preventDefault();
                                void lookupFoodBarcode(foodBarcodeInput);
                              }
                            }}
                            placeholder="z.B. 7613035614611"
                            value={foodBarcodeInput}
                          />
                        </label>
                        <button
                          className="button primary"
                          disabled={foodBarcodeBusy}
                          onClick={() => void lookupFoodBarcode(foodBarcodeInput)}
                          type="button"
                        >
                          {foodBarcodeBusy ? "Suche…" : foodBarcodeCreateMode ? "Erstellen / öffnen" : "Übernehmen"}
                        </button>
                      </div>
                      {(foodBarcodeStatus || foodCameraError) && (
                        <div
                          role="status"
                          className={`nutrition-barcode-message ${
                            foodCameraError ? "error" : ""
                          }`}
                        >
                          {foodCameraError || foodBarcodeStatus}
                        </div>
                      )}
                    </div>
                  )}
                  {foodBarcodeCreateMode ? (
                    <div className="form-actions">
                      <button className="button secondary" type="button" disabled={foodBarcodeBusy}
                        onClick={() => {
                          const code = normalizeBarcodes([foodBarcodeInput])[0] ?? "";
                          if (/^[0-9]{8,128}$/.test(code)) onFoodFormChange({ ...foodForm, barcodes: [code] });
                          resetFoodBarcodePanel();
                        }}>
                        Manuell anlegen
                      </button>
                      <button className="button secondary" type="button" onClick={cancelFoodEditor}>
                        Schließen
                      </button>
                    </div>
                  ) : <>
                  <TextInput
                    label="Name"
                    onChange={(name) => onFoodFormChange({ ...foodForm, name })}
                    required
                    value={foodForm.name}
                  />
                  <TextInput
                    label="Emoji"
                    maxLength={32}
                    onChange={(emoji) =>
                      onFoodFormChange({ ...foodForm, emoji })
                    }
                    value={foodForm.emoji}
                  />
                  <TextInput
                    label="Markenname (optional)"
                    onChange={(brand) =>
                      onFoodFormChange({ ...foodForm, brand })
                    }
                    value={foodForm.brand}
                  />
                  <label>
                    <span>Produktgruppe (optional)</span>
                    <select
                      onChange={(event) =>
                        selectFoodProductGroup(event.target.value)
                      }
                      value={foodForm.product_group_id}
                    >
                      <option value="">Keine</option>
                      {productGroups.map((group) => (
                        <option key={group.id} value={group.id}>
                          {group.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Einheit</span>
                    <select
                      onChange={(event) =>
                        selectFoodProductUnit(event.target.value)
                      }
                      required
                      value={foodForm.product_unit_id}
                    >
                      <option value="">Einheit auswaehlen</option>
                      {productUnits.map((unit) => (
                        <option key={unit.id} value={unit.id}>
                          {unit.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <FractionNumberInput
                    label="Minimumstand (optional)"
                    onChange={(minimum_quantity) =>
                      onFoodFormChange({ ...foodForm, minimum_quantity })
                    }
                    value={foodForm.minimum_quantity}
                  />
                  <label>
                    <span>Lagerort</span>
                    <select
                      onChange={(event) =>
                        onFoodFormChange({
                          ...foodForm,
                          storage_location: event.target.value,
                        })
                      }
                      value={foodForm.storage_location}
                    >
                      <option value="">Ohne Lagerort</option>
                      {foodStorageLocationOptions.map((location) => (
                        <option key={location} value={location}>
                          {location}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="food-conversion-editor">
                    <div className="food-conversion-head">
                      <span>EAN-Codes (optional)</span>
                      <button
                        className="button secondary"
                        disabled={foodForm.barcodes.length >= 100}
                        onClick={() => onFoodFormChange({ ...foodForm, barcodes: [...foodForm.barcodes, ""] })}
                        type="button"
                      >
                        <Plus size={16} /> EAN hinzufügen
                      </button>
                    </div>
                    {foodForm.barcodes.map((code, index) => (
                      <div className="food-barcode-row" key={index}>
                        <label>
                          <span>EAN-Code {index + 1}</span>
                          <input
                            inputMode="numeric"
                            maxLength={128}
                            onChange={(event) => onFoodFormChange({
                              ...foodForm,
                              barcodes: foodForm.barcodes.map((value, position) => position === index ? event.target.value : value),
                            })}
                            type="text"
                            value={code}
                          />
                        </label>
                        <button
                          className="icon-button danger"
                          onClick={() => {
                            const barcodes = foodForm.barcodes.filter((_, position) => position !== index);
                            onFoodFormChange({ ...foodForm, barcodes: barcodes.length ? barcodes : [""] });
                          }}
                          title={`EAN-Code ${index + 1} entfernen`}
                          type="button"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                    <span className="food-barcode-hint">Alle Codes verwenden dieselben Nährwerte und denselben Bestand.</span>
                  </div>
                  <DateInput
                    label="Einlagerungsdatum"
                    onChange={(purchase_date) =>
                      onFoodFormChange({ ...foodForm, purchase_date })
                    }
                    required
                    value={foodForm.purchase_date}
                  />
                  <NumberInput
                    label="Haltbarkeit bis Ablauf (Tage)"
                    min="0"
                    onChange={(expiry_days) =>
                      onFoodFormChange({ ...foodForm, expiry_days })
                    }
                    required
                    step="1"
                    value={foodForm.expiry_days}
                  />
                  <NumberInput
                    label="Preis (optional)"
                    onChange={(price) =>
                      onFoodFormChange({ ...foodForm, price })
                    }
                    value={foodForm.price}
                  />
                  <div className="inline-field-pair">
                    <NumberInput
                      label={`1 ${selectedFoodProductUnitName} =`}
                      onChange={(serving_size) =>
                        onFoodFormChange({ ...foodForm, serving_size })
                      }
                      value={foodForm.serving_size}
                    />
                    <label>
                      <span>Umrechnungseinheit</span>
                      <select
                        onChange={(event) =>
                          onFoodFormChange({
                            ...foodForm,
                            serving_unit: event.target.value,
                          })
                        }
                        required
                        value={selectedServingUnit}
                      >
                        <option value="">Einheit auswählen</option>
                        {servingUnitOptions.map(({ value, label }) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="food-conversion-editor">
                    <div className="food-conversion-head">
                      <span>Weitere Umrechnungen</span>
                      <button
                        className="icon-button compact"
                        onClick={addFoodConversion}
                        title="Umrechnung hinzufügen"
                        type="button"
                      >
                        <Plus size={15} />
                      </button>
                    </div>
                    {foodForm.conversions.length === 0 ? (
                      <div className="food-conversion-empty">Keine weiteren Umrechnungen</div>
                    ) : (
                      foodForm.conversions.map((conversion, index) => (
                        <div className="food-conversion-row" key={index}>
                          <label>
                            <span>Ausgangseinheit</span>
                            <span className="food-conversion-source">
                              <span aria-hidden="true">1</span>
                              <input
                                maxLength={32}
                                onChange={(event) => updateFoodConversion(index, { source_unit: event.target.value })}
                                placeholder={selectedFoodProductUnitName}
                                value={conversion.source_unit}
                              />
                            </span>
                          </label>
                          <NumberInput
                            label="Menge"
                            onChange={(quantity) =>
                              updateFoodConversion(index, { quantity })
                            }
                            step="any"
                            value={conversion.quantity}
                          />
                          <TextInput
                            label="Zieleinheit"
                            maxLength={32}
                            onChange={(unit) => updateFoodConversion(index, { unit })}
                            value={conversion.unit}
                          />
                          <button
                            className="icon-button danger compact"
                            onClick={() => removeFoodConversion(index)}
                            title="Umrechnung löschen"
                            type="button"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="master-data-number-grid">
                    <NumberInput
                      label="Kalorien / 100g"
                      onChange={(calories_per_100g) =>
                        onFoodFormChange({ ...foodForm, calories_per_100g })
                      }
                      value={foodForm.calories_per_100g}
                    />
                    <NumberInput
                      label="Protein / 100g"
                      onChange={(protein_per_100g) =>
                        onFoodFormChange({ ...foodForm, protein_per_100g })
                      }
                      value={foodForm.protein_per_100g}
                    />
                    <NumberInput
                      label="Fett / 100g"
                      onChange={(fat_per_100g) =>
                        onFoodFormChange({ ...foodForm, fat_per_100g })
                      }
                      value={foodForm.fat_per_100g}
                    />
                    <NumberInput
                      label="Kohlenhydrate / 100g"
                      onChange={(carbs_per_100g) =>
                        onFoodFormChange({ ...foodForm, carbs_per_100g })
                      }
                      value={foodForm.carbs_per_100g}
                    />
                    <NumberInput
                      label="Ballaststoffe (g / 100 g)"
                      min="0"
                      step="any"
                      onChange={(fiber_per_100g) => onFoodFormChange({ ...foodForm, fiber_per_100g })}
                      value={foodForm.fiber_per_100g}
                    />
                    <NumberInput
                      label="Zucker (g / 100 g)"
                      min="0"
                      step="any"
                      onChange={(sugar_per_100g) => onFoodFormChange({ ...foodForm, sugar_per_100g })}
                      value={foodForm.sugar_per_100g}
                    />
                    <NumberInput
                      label="Koffein (mg / 100 g, optional)"
                      min="0"
                      step="any"
                      onChange={(caffeine_mg_per_100g) => onFoodFormChange({ ...foodForm, caffeine_mg_per_100g })}
                      value={foodForm.caffeine_mg_per_100g}
                    />
                  </div>
                  <MasterDataFormActions
                    editing={editingFoodId !== null}
                    onCancel={cancelFoodEditor}
                  />
                  </>}
                </form>
              </section>
            </ModalBackdrop>
          )}
        </section>
      )}

      {activeTab === "locations" && (
        <section className="location-master-view">
          <div className="location-master-header">
            <h3>Standorte</h3>
            <button
              className="button primary location-add-button"
              onClick={() => {
                onCancelEditingStorageLocation();
                setLocationEditorOpen(true);
              }}
              type="button"
            >
              Hinzufügen
            </button>
          </div>

          <div className="location-table-wrap">
            <table className="location-master-table">
              <thead>
                <tr>
                  <th className="location-action-heading">
                    <Eye size={16} />
                  </th>
                  <th>Name</th>
                </tr>
              </thead>
              <tbody>
                {storageLocations.length === 0 ? (
                  <tr>
                    <td colSpan={2}>
                      <EmptyState label="Keine Standorte vorhanden" />
                    </td>
                  </tr>
                ) : (
                  storageLocations.map((location) => (
                    <tr key={location.id}>
                      <td className="location-actions-cell">
                        <button
                          className="location-action-button edit"
                          onClick={() => {
                            onEditStorageLocation(location);
                            setLocationEditorOpen(true);
                          }}
                          title="Standort bearbeiten"
                          type="button"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          className="location-action-button delete"
                          onClick={() => onDeleteStorageLocation(location.id)}
                          title="Standort löschen"
                          type="button"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                      <td>{location.name}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {locationEditorOpen && (
            <ModalBackdrop
              onClose={() => {
                onCancelEditingStorageLocation();
                setLocationEditorOpen(false);
              }}
            >
              <section className="modal-panel">
                <div className="panel-header">
                  <h2>
                    {editingStorageLocationId === null
                      ? "Standort hinzufügen"
                      : "Standort bearbeiten"}
                  </h2>
                  <button
                    className="icon-button"
                    onClick={() => {
                      onCancelEditingStorageLocation();
                      setLocationEditorOpen(false);
                    }}
                    title="Schliessen"
                    type="button"
                  >
                    <X size={16} />
                  </button>
                </div>
                <form
                  className="master-data-form"
                  onSubmit={(event) => {
                    void Promise.resolve(onStorageLocationSubmit(event)).then(
                      () => setLocationEditorOpen(false),
                    );
                  }}
                >
                  <TextInput
                    label="Name"
                    onChange={(name) =>
                      onStorageLocationFormChange({
                        ...storageLocationForm,
                        name,
                      })
                    }
                    required
                    value={storageLocationForm.name}
                  />
                  <MasterDataFormActions
                    editing={editingStorageLocationId !== null}
                    onCancel={() => {
                      onCancelEditingStorageLocation();
                      setLocationEditorOpen(false);
                    }}
                  />
                </form>
              </section>
            </ModalBackdrop>
          )}
        </section>
      )}

      {activeTab === "units" && (
        <section className="unit-master-view">
          <div className="unit-master-header">
            <h3>Mengeneinheiten</h3>
            <button
              className="button primary unit-add-button"
              onClick={() => {
                onCancelEditingProductUnit();
                setProductUnitEditorOpen(true);
              }}
              type="button"
            >
              Hinzufügen
            </button>
          </div>

          <div className="unit-table-wrap">
            <table className="unit-master-table">
              <thead>
                <tr>
                  <th className="unit-action-heading">
                    <Eye size={16} />
                  </th>
                  <th>Name</th>
                  <th>Standardumrechnung</th>
                </tr>
              </thead>
              <tbody>
                {productUnits.length === 0 ? (
                  <tr>
                    <td colSpan={3}>
                      <EmptyState label="Keine Mengeneinheiten vorhanden" />
                    </td>
                  </tr>
                ) : (
                  productUnits.map((unit) => (
                    <tr key={unit.id}>
                      <td className="unit-actions-cell">
                        <button
                          className="unit-action-button edit"
                          onClick={() => {
                            onEditProductUnit(unit);
                            setProductUnitEditorOpen(true);
                          }}
                          title="Mengeneinheit bearbeiten"
                          type="button"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          className="unit-action-button delete"
                          onClick={() => onDeleteProductUnit(unit.id)}
                          title="Mengeneinheit löschen"
                          type="button"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                      <td>{unit.name}</td>
                      <td>
                        {unit.default_conversion_quantity != null && unit.default_conversion_unit
                          ? `1 ${unit.name} = ${formatFractionalQuantity(unit.default_conversion_quantity)} ${unit.default_conversion_unit}`
                          : "–"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {productUnitEditorOpen && (
            <ModalBackdrop
              onClose={() => {
                onCancelEditingProductUnit();
                setProductUnitEditorOpen(false);
              }}
            >
              <section className="modal-panel">
                <div className="panel-header">
                  <h2>
                    {editingProductUnitId === null
                      ? "Mengeneinheit hinzufügen"
                      : "Mengeneinheit bearbeiten"}
                  </h2>
                  <button
                    className="icon-button"
                    onClick={() => {
                      onCancelEditingProductUnit();
                      setProductUnitEditorOpen(false);
                    }}
                    title="Schliessen"
                    type="button"
                  >
                    <X size={16} />
                  </button>
                </div>
                <form
                  className="master-data-form"
                  onSubmit={(event) => {
                    void onProductUnitSubmit(event).then((saved) => {
                      if (saved) setProductUnitEditorOpen(false);
                    });
                  }}
                >
                  {foodError && <div className="notice error" role="alert">{foodError}</div>}
                  <ProductUnitFields
                    allowExistingConversion={editingProductUnitId !== null}
                    form={productUnitForm}
                    onChange={onProductUnitFormChange}
                    productUnits={productUnits}
                  />
                  <MasterDataFormActions
                    editing={editingProductUnitId !== null}
                    onCancel={() => {
                      onCancelEditingProductUnit();
                      setProductUnitEditorOpen(false);
                    }}
                  />
                </form>
              </section>
            </ModalBackdrop>
          )}
        </section>
      )}

      {activeTab === "groups" && (
        <section className="group-master-view">
          <div className="group-master-header">
            <h3>Produktgruppen</h3>
            <button
              className="button primary group-add-button"
              onClick={() => {
                onCancelEditingProductGroup();
                setProductGroupEditorOpen(true);
              }}
              type="button"
            >
              Hinzufügen
            </button>
          </div>

          <div className="group-table-wrap">
            <table className="group-master-table">
              <thead>
                <tr>
                  <th className="group-action-heading">
                    <Eye size={16} />
                  </th>
                  <th>Name</th>
                  <th>Einkaufspriorität</th>
                  <th>Standardstandort</th>
                  <th>Standardhaltbarkeit</th>
                </tr>
              </thead>
              <tbody>
                {productGroups.length === 0 ? (
                  <tr>
                    <td colSpan={5}>
                      <EmptyState label="Keine Produktgruppen vorhanden" />
                    </td>
                  </tr>
                ) : (
                  productGroups.map((group) => (
                    <tr key={group.id}>
                      <td className="group-actions-cell">
                        <button
                          className="group-action-button edit"
                          onClick={() => {
                            onEditProductGroup(group);
                            setProductGroupEditorOpen(true);
                          }}
                          title="Produktgruppe bearbeiten"
                          type="button"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          className="group-action-button delete"
                          onClick={() => onDeleteProductGroup(group.id)}
                          title="Produktgruppe löschen"
                          type="button"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                      <td>{group.name}</td>
                      <td>{group.priority ?? 0}</td>
                      <td>{group.default_storage_location ?? "-"}</td>
                      <td>
                        {group.default_expiry_days === null ||
                        group.default_expiry_days === undefined
                          ? "-"
                          : `${formatNumber(group.default_expiry_days, 0)} Tage`}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {productGroupEditorOpen && (
            <ModalBackdrop
              onClose={() => {
                onCancelEditingProductGroup();
                setProductGroupEditorOpen(false);
              }}
            >
              <section className="modal-panel">
                <div className="panel-header">
                  <h2>
                    {editingProductGroupId === null
                      ? "Produktgruppe hinzufügen"
                      : "Produktgruppe bearbeiten"}
                  </h2>
                  <button
                    className="icon-button"
                    onClick={() => {
                      onCancelEditingProductGroup();
                      setProductGroupEditorOpen(false);
                    }}
                    title="Schliessen"
                    type="button"
                  >
                    <X size={16} />
                  </button>
                </div>
                <form
                  className="master-data-form"
                  onSubmit={async (event) => {
                    if (await onProductGroupSubmit(event)) {
                      setProductGroupEditorOpen(false);
                    }
                  }}
                >
                  <TextInput
                    label="Name"
                    onChange={(name) =>
                      onProductGroupFormChange({ ...productGroupForm, name })
                    }
                    required
                    value={productGroupForm.name}
                  />
                  <NumberInput
                    label="Einkaufspriorität (höhere Werte zuerst)"
                    min="0"
                    onChange={(priority) => onProductGroupFormChange({ ...productGroupForm, priority })}
                    step="1"
                    value={productGroupForm.priority}
                  />
                  <label>
                    <span>Standardstandort</span>
                    <select
                      onChange={(event) =>
                        onProductGroupFormChange({
                          ...productGroupForm,
                          default_storage_location: event.target.value,
                        })
                      }
                      value={productGroupForm.default_storage_location}
                    >
                      <option value="">Keiner</option>
                      {storageLocations.map((location) => (
                        <option key={location.id} value={location.name}>
                          {location.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <NumberInput
                    label="Standardhaltbarkeit"
                    min="0"
                    onChange={(default_expiry_days) =>
                      onProductGroupFormChange({
                        ...productGroupForm,
                        default_expiry_days,
                      })
                    }
                    step="1"
                    value={productGroupForm.default_expiry_days}
                  />
                  <MasterDataFormActions
                    editing={editingProductGroupId !== null}
                    onCancel={() => {
                      onCancelEditingProductGroup();
                      setProductGroupEditorOpen(false);
                    }}
                  />
                </form>
              </section>
            </ModalBackdrop>
          )}
        </section>
      )}
    </div>
  );
}

function MasterDataFormActions({
  editing,
  onCancel,
}: {
  editing: boolean;
  onCancel: () => void;
}) {
  return (
    <div className="form-actions">
      <button className="button primary" type="submit">
        {editing ? <Pencil size={16} /> : <Plus size={16} />}
        {editing ? "Speichern" : "Anlegen"}
      </button>
      {editing && (
        <button className="button secondary" onClick={onCancel} type="button">
          <X size={16} />
          Abbrechen
        </button>
      )}
    </div>
  );
}

function MasterDataRow({
  detail,
  editing,
  onDelete,
  onEdit,
  title,
}: {
  detail?: string;
  editing: boolean;
  onDelete: () => void;
  onEdit: () => void;
  title: string;
}) {
  return (
    <div className={`master-data-row ${editing ? "editing" : ""}`}>
      <div>
        <strong>{title}</strong>
        {detail && <span>{detail}</span>}
      </div>
      <div className="icon-actions">
        <button
          className={`icon-button ${editing ? "active" : ""}`}
          onClick={onEdit}
          title="Bearbeiten"
          type="button"
        >
          <Pencil size={16} />
        </button>
        <button
          className="icon-button danger"
          onClick={onDelete}
          title="Loeschen"
          type="button"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}

function findFoodBySuggestion(foods: Food[], query: string) {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return null;
  return foods.find((food) => {
    const label = formatFoodSuggestionLabel(food).toLowerCase();
    return label === normalizedQuery || food.name.toLowerCase() === normalizedQuery || foodBarcodes(food).includes(normalizedQuery);
  }) ?? null;
}

function findFoodByIngredientForm(foods: Food[], form: RecipeIngredientForm) {
  const foodId = optionalNumber(form.food_id);
  if (foodId !== null && foodId > 0) {
    const selectedFood = foods.find((food) => food.id === foodId);
    if (selectedFood) {
      return selectedFood;
    }
  }

  return findFoodBySuggestion(foods, form.food_query);
}

type RecipeIngredientPreview = {
  food: Pick<
    Food,
    | "calories_per_100g"
    | "protein_per_100g"
    | "fat_per_100g"
    | "carbs_per_100g"
    | "product_unit_id"
    | "serving_size"
    | "serving_unit"
    | "conversions"
  >;
  quantity: number;
  unit: string;
};

function normalizedUnitName(unit?: string | null) {
  return (unit ?? "").trim().toLowerCase();
}

function unitOptionsWithCurrent(units: string[], currentUnit: string, retainCurrent = true) {
  const currentName = normalizedUnitName(currentUnit);
  const hasCurrentUnit = units.some((unit) => normalizedUnitName(unit) === currentName);
  const options = units.map((unit) => ({
    value: normalizedUnitName(unit) === currentName ? currentUnit : unit,
    label: unit,
  }));
  if (retainCurrent && currentName && !hasCurrentUnit) {
    options.push({ value: currentUnit, label: `${currentUnit} (bisherige Einheit)` });
  }
  return options;
}

function productUnitNameForFood(
  food: Pick<Food, "product_unit_id" | "serving_unit">,
  productUnits: ProductUnit[] = [],
) {
  return food.product_unit_id
    ? productUnits.find((unit) => unit.id === food.product_unit_id)?.name ??
        food.serving_unit
    : food.serving_unit;
}

function foodUnitOptions(
  food:
    | (Pick<Food, "product_unit_id" | "serving_unit" | "conversions">)
    | null
    | undefined,
  productUnits: ProductUnit[] = [],
  currentUnit = "",
) {
  const declaredUnits = food ? foodInventoryUnitNames(food, productUnits) : [];
  const unitNames = new Set(declaredUnits.map(normalizedUnitName));
  const configuredUnits = productUnits.filter(
    ({ name }) => unitQuantityToGrams(1, name) !== null || unitNames.has(normalizedUnitName(name)),
  );
  const units = configuredUnitNames([...configuredUnits, ...declaredUnits.map((name) => ({ name }))]);
  return unitOptionsWithCurrent(units, currentUnit, Boolean(food));
}

function foodQuantityToGrams(
  food: Pick<
    Food,
    "product_unit_id" | "serving_size" | "serving_unit" | "conversions"
  >,
  quantity: number,
  unit: string,
  productUnits: ProductUnit[] = [],
) {
  const grams = foodGramsPerUnit(food, productUnitNameForFood(food, productUnits), unit);
  return normalizeFractionalQuantityValue(quantity) * (grams ?? 1);
}

function foodQuantityFromGrams(
  food: Pick<
    Food,
    "product_unit_id" | "serving_size" | "serving_unit" | "conversions"
  >,
  grams: number,
  unit: string,
  productUnits: ProductUnit[] = [],
) {
  const gramsPerUnit = foodGramsPerUnit(food, productUnitNameForFood(food, productUnits), unit);
  return Math.max(grams, 0) / (gramsPerUnit ?? 1);
}

function formatAdditionalFoodQuantity(food: Food, amount: string, unit: string, productUnits: ProductUnit[]) {
  const quantity = toQuantityNumber(amount);
  if (!Number.isFinite(quantity) || quantity <= 0) return null;

  const currentUnit = normalizedUnitName(unit);
  const conversion = food.conversions?.find((row) => row.quantity > 0 && normalizedUnitName(row.unit) === currentUnit);
  if (!conversion) return null;

  const primaryUnit = productUnitNameForFood(food, productUnits);
  const targetUnit = conversion.target_unit;
  const referenceUnit = targetUnit && normalizedUnitName(targetUnit) !== normalizedUnitName(primaryUnit)
    ? targetUnit
    : food.serving_unit;
  if (currentUnit === normalizedUnitName(referenceUnit)) return null;

  const selectedFactor = foodGramsPerUnit(food, primaryUnit, unit);
  const referenceFactor = foodGramsPerUnit(food, primaryUnit, referenceUnit);
  if (!selectedFactor || !referenceFactor) return null;

  const converted = quantity * selectedFactor / referenceFactor;
  return Number.isFinite(converted) ? `${formatFractionalQuantity(converted)} ${referenceUnit}` : null;
}

function getIngredientWeight(
  ingredients: RecipeIngredientPreview[],
  productUnits: ProductUnit[] = [],
) {
  return ingredients.reduce((total, ingredient) => {
    return (
      total +
      foodQuantityToGrams(
        ingredient.food,
        ingredient.quantity,
        ingredient.unit,
        productUnits,
      )
    );
  }, 0);
}

function getRecipeIngredientWeight(
  recipe?: Recipe | null,
  pendingIngredients: PendingRecipeIngredient[] = [],
  productUnits: ProductUnit[] = [],
) {
  return getIngredientWeight(recipe?.ingredients ?? pendingIngredients, productUnits);
}

function getIngredientMacroPreview(
  ingredients: RecipeIngredientPreview[],
  servings = 1,
  productUnits: ProductUnit[] = [],
) {
  const emptyTotals: MacroValues = {
    calories: 0,
    protein: 0,
    fat: 0,
    carbs: 0,
  };
  const total = ingredients.reduce<MacroValues>(
    (values, ingredient) => {
      const grams = foodQuantityToGrams(
        ingredient.food,
        ingredient.quantity,
        ingredient.unit,
        productUnits,
      );
      const factor = grams / 100;
      return {
        calories: values.calories + ingredient.food.calories_per_100g * factor,
        protein: values.protein + ingredient.food.protein_per_100g * factor,
        fat: values.fat + ingredient.food.fat_per_100g * factor,
        carbs: values.carbs + ingredient.food.carbs_per_100g * factor,
      };
    },
    emptyTotals,
  );
  const safeServings = servings || 1;
  return {
    per_serving: {
      calories: total.calories / safeServings,
      protein: total.protein / safeServings,
      fat: total.fat / safeServings,
      carbs: total.carbs / safeServings,
    },
    total,
  };
}

function getIngredientCalories(
  ingredient: RecipeIngredientPreview,
  productUnits: ProductUnit[] = [],
) {
  return (
    ingredient.food.calories_per_100g *
    (foodQuantityToGrams(
      ingredient.food,
      ingredient.quantity,
      ingredient.unit,
      productUnits,
    ) /
      100)
  );
}

function recipeDurationMinutes(recipe: Recipe) {
  const { prep_time_minutes: prep, cook_time_minutes: cook } = recipe;
  return prep == null && cook == null ? null : (prep ?? 0) + (cook ?? 0);
}

const initialRecipeFilters: RecipeFilterValues = {
  tags: [],
  totalMinutes: null,
  prepMinutes: null,
  calories: null,
};

function matchesRecipeTime(minutes: number | null | undefined, limit: number | null) {
  return limit === null || (minutes != null && minutes <= limit);
}

function RecipesPage({
  editingRecipeId,
  editorOpen,
  foods,
  form,
  ingredientForms,
  mealLogs,
  onCalculate,
  onCloseEditor,
  onCreateRecipe,
  onDeleteIngredient,
  onDeletePendingIngredient,
  onDeleteRecipe,
  onEditRecipe,
  onExportRecipe,
  onDuplicateRecipe,
  canImportRecipes,
  onRecipesImported,
  transferBusy,
  transferMessage,
  onFormChange,
  onIngredientAmountChange,
  onIngredientFormChange,
  onIngredientSubmit,
  onPendingIngredientAmountChange,
  onPrepareRecipe,
  onSchedulePreparedRecipeServings,
  onRecipeStepAdd,
  onRecipeStepDraftChange,
  onRecipeStepRemove,
  onSyncShoppingList,
  onSubmit,
  pendingIngredients,
  productUnits,
  recipeStepDraft,
  recipeNutrition,
  recipes,
  title,
  userId,
}: {
  editingRecipeId: number | null;
  editorOpen: boolean;
  foods: Food[];
  form: RecipeForm;
  ingredientForms: Record<number, RecipeIngredientForm>;
  mealLogs: MealLog[];
  onCalculate: (recipeId: number) => void;
  onCloseEditor: () => void;
  onCreateRecipe: () => void;
  onDeleteIngredient: (recipeId: number, ingredientId: number) => void;
  onDeletePendingIngredient: (tempId: string) => void;
  onDeleteRecipe: (recipeId: number) => void;
  onEditRecipe: (recipe: Recipe) => void;
  onExportRecipe?: (recipe: Recipe) => void;
  onDuplicateRecipe: (recipeId: number) => void;
  canImportRecipes: boolean;
  onRecipesImported: () => Promise<void>;
  transferBusy: boolean;
  transferMessage: string;
  onFormChange: Dispatch<SetStateAction<RecipeForm>>;
  onIngredientAmountChange: (
    ingredient: RecipeIngredient,
    quantity: string,
  ) => void;
  onIngredientFormChange: (
    recipeId: number,
    value: RecipeIngredientForm,
  ) => void;
  onIngredientSubmit: (recipeId: number, event: FormEvent) => void;
  onPendingIngredientAmountChange: (tempId: string, quantity: string) => void;
  onPrepareRecipe: (recipeId: number, prepareSubrecipes: boolean) => Promise<RecipePrepareResult>;
  onSchedulePreparedRecipeServings: (
    result: RecipePrepareResult,
    startDate: string,
    slots: MealPrepSelection[],
  ) => Promise<number>;
  onRecipeStepAdd: () => void;
  onRecipeStepDraftChange: (value: string) => void;
  onRecipeStepRemove: (index: number) => void;
  onSyncShoppingList: (recipeId: number, mode: RecipeShoppingListMode) => Promise<RecipeShoppingListSyncResult>;
  onSubmit: (event: FormEvent) => void;
  pendingIngredients: PendingRecipeIngredient[];
  productUnits: ProductUnit[];
  recipeStepDraft: string;
  recipeNutrition: Record<number, RecipeNutrition>;
  recipes: Recipe[];
  title: "Gerichte" | "Rezepte";
  userId: number;
}) {
  const [recipeImportOpen, setRecipeImportOpen] = useState(false);
  const closeRecipeImport = useCallback(() => setRecipeImportOpen(false), []);
  const editingRecipe =
    editingRecipeId === null
      ? null
      : recipes.find((recipe) => recipe.id === editingRecipeId) ?? null;
  const ingredientFormKey = editingRecipeId ?? draftRecipeIngredientKey;
  const ingredientForm =
    ingredientForms[ingredientFormKey] ?? initialRecipeIngredientForm;
  const selectedIngredientFood = findFoodByIngredientForm(foods, ingredientForm);
  const ingredientUnits = selectedIngredientFood
    ? foodInventoryUnitNames(selectedIngredientFood, productUnits)
    : [];
  const ingredientUnit = ingredientUnits.includes(ingredientForm.unit) ? ingredientForm.unit : "";
  const ingredientWeight = getRecipeIngredientWeight(
    editingRecipe,
    pendingIngredients,
    productUnits,
  );
  const servingCount = parseQuantityInput(form.servings);
  const perServingWeight = servingCount > 0 ? ingredientWeight / servingCount : null;
  const perServingNutrition = servingCount > 0
    ? getIngredientMacroPreview(editingRecipe?.ingredients ?? pendingIngredients, servingCount, productUnits).per_serving
    : null;
  const recipeSteps = splitRecipeSteps(form.instructions);
  const [ingredientEditorOpen, setIngredientEditorOpen] = useState(false);
  const [preparingRecipeId, setPreparingRecipeId] = useState<number | null>(null);
  const [shoppingChoiceRecipeId, setShoppingChoiceRecipeId] = useState<number | null>(null);
  const [subrecipeChoice, setSubrecipeChoice] = useState<(RecipePrepareOptions & { recipeId: number }) | null>(null);
  const stockActionInFlight = useRef(false);
  const [shoppingSyncResults, setShoppingSyncResults] = useState<
    Record<number, RecipeShoppingListSyncResult>
  >({});
  const [shoppingSyncingRecipeId, setShoppingSyncingRecipeId] = useState<
    number | null
  >(null);
  const [prepareResults, setPrepareResults] = useState<
    Record<number, RecipePrepareResult>
  >({});
  const [preparingInventoryRecipeId, setPreparingInventoryRecipeId] = useState<
    number | null
  >(null);
  const [preparedPlanOpen, setPreparedPlanOpen] = useState(false);
  const [plannedServingCount, setPlannedServingCount] = useState(0);
  const [prepareMessages, setPrepareMessages] = useState<Record<number, string>>(
    {},
  );
  const [recipeFilters, setRecipeFilters] = useState(initialRecipeFilters);
  const [recipeSort, setRecipeSort] = useState<RecipeSort>("name");
  const recipeCaloriesById = useMemo(() => {
    return new Map(
      recipes.map((recipe) => [
        recipe.id,
        getIngredientMacroPreview(recipe.ingredients, recipe.servings, productUnits)
          .per_serving.calories,
      ]),
    );
  }, [productUnits, recipes]);
  const recipeTags = useMemo(() => {
    const tags = new Map<string, string>();
    for (const recipe of recipes) {
      for (const tag of recipe.tags ?? []) {
        const label = tag.trim();
        const key = label.toLowerCase();
        if (label && !tags.has(key)) tags.set(key, label);
      }
    }
    return [...tags.values()].sort((a, b) => a.localeCompare(b, "de"));
  }, [recipes]);
  const recipeFilterBounds = useMemo(() => {
    const bounds = { totalMinutes: 0, prepMinutes: 0 };
    for (const recipe of recipes) {
      bounds.totalMinutes = Math.max(bounds.totalMinutes, recipeDurationMinutes(recipe) ?? 0);
      bounds.prepMinutes = Math.max(bounds.prepMinutes, recipe.prep_time_minutes ?? 0);
    }
    return bounds;
  }, [recipes]);
  const visibleRecipes = useMemo(() => {
    const { totalMinutes, prepMinutes, calories: calorieRange, tags } = recipeFilters;
    const tagKeys = tags.map((tag) => tag.toLowerCase());
    return recipes
      .filter((recipe) => {
        const calories = Math.round(recipeCaloriesById.get(recipe.id) ?? 0);
        return matchesRecipeTime(recipeDurationMinutes(recipe), totalMinutes)
          && matchesRecipeTime(recipe.prep_time_minutes, prepMinutes)
          && (calorieRange === null || (calories >= calorieRange[0] && calories <= calorieRange[1]))
          && tagKeys.every((key) => recipe.tags?.some((tag) => tag.trim().toLowerCase() === key));
      })
      .sort((first, second) => {
        if (recipeSort === "calories" || recipeSort === "calories-desc") {
          const firstCalories = recipeCaloriesById.get(first.id) ?? 0;
          const secondCalories = recipeCaloriesById.get(second.id) ?? 0;
          const caloriesComparison = firstCalories - secondCalories;
          return (
            (recipeSort === "calories"
              ? caloriesComparison
              : -caloriesComparison) ||
            first.name.localeCompare(second.name, "de")
          );
        }
        if (recipeSort === "servings") {
          return first.servings - second.servings || first.name.localeCompare(second.name, "de");
        }
        if (recipeSort === "tag") {
          return (
            (first.tags?.[0] ?? "").localeCompare(second.tags?.[0] ?? "", "de") ||
            first.name.localeCompare(second.name, "de")
          );
        }
        return first.name.localeCompare(second.name, "de");
      });
  }, [recipeCaloriesById, recipeFilters, recipeSort, recipes]);
  const preparingRecipe =
    preparingRecipeId === null
      ? null
      : recipes.find((recipe) => recipe.id === preparingRecipeId) ?? null;
  const preparingSteps = splitRecipeSteps(preparingRecipe?.instructions);
  const preparingSpices = preparingRecipe?.spices ?? [];
  const preparingShoppingSyncResult =
    preparingRecipe === null ? null : shoppingSyncResults[preparingRecipe.id] ?? null;
  const preparingShoppingChoice = preparingRecipe !== null && shoppingChoiceRecipeId === preparingRecipe.id;
  const preparingSubrecipeChoice = subrecipeChoice?.recipeId === preparingRecipe?.id ? subrecipeChoice : null;
  const preparingNeedsSubrecipes = preparingShoppingSyncResult?.requires_subrecipe_preparation;
  const preparingHasShortage = preparingNeedsSubrecipes || Boolean(preparingShoppingSyncResult?.missing.length);
  const preparingShoppingSyncing =
    preparingRecipe !== null && shoppingSyncingRecipeId === preparingRecipe.id;
  const preparingInventoryBusy =
    preparingRecipe !== null && preparingInventoryRecipeId === preparingRecipe.id;
  const preparingResult =
    preparingRecipe === null ? null : prepareResults[preparingRecipe.id] ?? null;
  const preparingMessage =
    preparingRecipe === null ? "" : prepareMessages[preparingRecipe.id] ?? "";
  const preparingSchedulePortions = Math.max(0, wholePreparedServingCount(preparingResult) - plannedServingCount);

  useEffect(() => {
    setIngredientEditorOpen(false);
  }, [editingRecipeId, editorOpen]);

  useEffect(() => {
    setRecipeFilters((current) => {
      const selectedKeys = new Set(current.tags.map((tag) => tag.toLowerCase()));
      const tags = recipeTags.filter((tag) => selectedKeys.has(tag.toLowerCase()));
      return tags.length === current.tags.length && tags.every((tag, index) => tag === current.tags[index])
        ? current
        : { ...current, tags };
    });
  }, [recipeTags]);

  async function syncPreparingRecipeShoppingList(recipeId: number, mode: RecipeShoppingListMode) {
    if (stockActionInFlight.current) return;
    stockActionInFlight.current = true;
    setShoppingSyncingRecipeId(recipeId);
    setPrepareMessages((current) => ({ ...current, [recipeId]: "" }));
    try {
      const result = await onSyncShoppingList(recipeId, mode);
      setShoppingSyncResults((current) => ({
        ...current,
        [recipeId]: result,
      }));
      setShoppingChoiceRecipeId(null);
    } catch (error) {
      setPrepareMessages((current) => ({ ...current, [recipeId]: apiErrorMessage(error) }));
    } finally {
      stockActionInFlight.current = false;
      setShoppingSyncingRecipeId(null);
    }
  }

  async function prepareInventoryRecipe(recipeId: number, prepareSubrecipes?: boolean) {
    if (stockActionInFlight.current) return;
    stockActionInFlight.current = true;
    setPreparingInventoryRecipeId(recipeId);
    setSubrecipeChoice(null);
    setPlannedServingCount(0);
    setPrepareMessages((current) => {
      const next = { ...current };
      delete next[recipeId];
      return next;
    });
    setPrepareResults((current) => {
      if (!(recipeId in current)) {
        return current;
      }
      const next = { ...current };
      delete next[recipeId];
      return next;
    });
    setShoppingSyncResults((current) => {
      if (!(recipeId in current)) {
        return current;
      }
      const next = { ...current };
      delete next[recipeId];
      return next;
    });
    try {
      if (prepareSubrecipes === undefined) {
        const options = await getRecipePrepareOptions(recipeId);
        if (options.subrecipes.length > 0) {
          setSubrecipeChoice({ recipeId, subrecipes: options.subrecipes });
          return;
        }
      }
      const result = await onPrepareRecipe(recipeId, prepareSubrecipes ?? false);
      setPrepareResults((current) => ({
        ...current,
        [recipeId]: result,
      }));
    } catch (error) {
      if (isRecipeStockShortageError(error)) {
        setShoppingChoiceRecipeId(recipeId);
      }

      setPrepareMessages((current) => ({
        ...current,
        [recipeId]:
          error instanceof Error
            ? error.message
            : "Gericht konnte nicht zubereitet werden.",
      }));
    } finally {
      stockActionInFlight.current = false;
      setPreparingInventoryRecipeId(null);
    }
  }

  function updateIngredientFoodSearch(query: string, food = findFoodBySuggestion(foods, query)) {
    onIngredientFormChange(ingredientFormKey, {
      ...ingredientForm,
      food_id: food ? String(food.id) : "",
      food_query: query,
      unit: food ? foodInventoryUnitNames(food, productUnits)[0] ?? "" : "",
    });
  }

  const ingredientFoodSearch = (
    <FoodSearchField
      foods={foods}
      onChange={updateIngredientFoodSearch}
      onSelect={(food) => updateIngredientFoodSearch(formatFoodSuggestionLabel(food), food)}
      required
      selectedFoodId={ingredientForm.food_id}
      value={ingredientForm.food_query}
    />
  );

  function openPreparingRecipe(recipeId: number) {
    setPreparingRecipeId(recipeId);
    setShoppingChoiceRecipeId(null);
    setSubrecipeChoice(null);
    setPlannedServingCount(0);
    setShoppingSyncResults((current) => {
      if (!(recipeId in current)) {
        return current;
      }
      const next = { ...current };
      delete next[recipeId];
      return next;
    });
    setPrepareResults((current) => {
      if (!(recipeId in current)) {
        return current;
      }
      const next = { ...current };
      delete next[recipeId];
      return next;
    });
    setPrepareMessages((current) => {
      if (!(recipeId in current)) {
        return current;
      }
      const next = { ...current };
      delete next[recipeId];
      return next;
    });
  }

  if (editorOpen) {
    return (
      <div className="recipe-builder-page">
        <section className="recipe-builder-shell">
          <div className="recipe-builder-topbar">
            <button
              className="recipe-builder-back"
              onClick={onCloseEditor}
              title="Zurück"
              type="button"
            >
              <ChevronLeft size={28} />
            </button>
            <h2>
              {editingRecipeId === null ? "Rezept erstellen" : "Rezept bearbeiten"}
            </h2>
          </div>
          <div className="recipe-builder-progress">
            <span />
          </div>

          <div className="recipe-builder-form">
            <section className="recipe-builder-section">
              <h3>Rezeptdetails</h3>
              <div className="recipe-builder-field-head">
                <span>Rezeptname</span>
                <small>Pflichtfeld</small>
              </div>
              <input
                aria-label="Rezeptname"
                autoFocus
                maxLength={200}
                onChange={(event) =>
                  onFormChange({ ...form, name: event.target.value })
                }
                required
                value={form.name}
              />

              <label className="recipe-builder-field">
                <span>Emoji</span>
                <input
                  maxLength={32}
                  onChange={(event) =>
                    onFormChange({ ...form, emoji: event.target.value })
                  }
                  value={form.emoji}
                />
              </label>

              <label className="recipe-builder-field">
                <span>Schlagwörter</span>
                <input
                  onChange={(event) =>
                    onFormChange({ ...form, tags: event.target.value })
                  }
                  placeholder="Frühstück, Mittagessen, Nudeln, Reis, vegetarisch"
                  value={form.tags}
                />
              </label>

              <RecipeImageField
                key={editingRecipeId ?? "new"}
                onChange={(image_path) => onFormChange((current) => ({ ...current, image_path }))}
                path={form.image_path}
              />

              <div className="recipe-builder-field-head">
                <span>Portionsanzahl</span>
                <small>Pflichtfeld</small>
              </div>
              <input
                aria-label="Portionsanzahl"
                inputMode="decimal"
                onChange={(event) =>
                  onFormChange({ ...form, servings: event.target.value })
                }
                pattern={fractionNumberPattern}
                required
                title="Zahl oder Bruch, z.B. 2/3"
                value={form.servings}
              />

              <label className="recipe-builder-field">
                <span>Gesamtgewicht</span>
                <div className="recipe-builder-suffix-field">
                  <input readOnly value={formatNumber(ingredientWeight)} />
                  <strong>g</strong>
                </div>
                {perServingWeight !== null && (
                  <small>{formatNumber(perServingWeight)} g pro Portion</small>
                )}
              </label>
            </section>

            <section className="recipe-builder-section">
              <div className="recipe-builder-section-head">
                <div>
                  <h3>Zutaten</h3>
                  <p>Zutatengewicht {formatNumber(ingredientWeight)} g</p>
                </div>
                <button
                  className="recipe-builder-round-button"
                  onClick={() => setIngredientEditorOpen((open) => !open)}
                  title="Zutat hinzufügen"
                  type="button"
                >
                  <Plus size={28} />
                </button>
              </div>

              {editingRecipeId === null ? (
                <>
                  <div className="recipe-builder-ingredients">
                    {pendingIngredients.length === 0 ? (
                      <div className="recipe-builder-empty">Keine Zutaten</div>
                    ) : (
                      pendingIngredients.map((ingredient) => (
                        <div
                          className="recipe-builder-ingredient"
                          key={ingredient.temp_id}
                        >
                          <Utensils size={28} />
                          <div>
                            <strong className="food-name-with-emoji">
                              <span aria-hidden="true">
                                {ingredient.food.emoji || defaultFoodEmoji}
                              </span>
                              <span>{ingredient.food.name}</span>
                            </strong>
                            <span>
                              {formatNumber(getIngredientCalories(ingredient, productUnits), 0)}{" "}
                              kcal · {formatNumber(ingredient.food.protein_per_100g)}P{" "}
                              {formatNumber(ingredient.food.fat_per_100g)}F{" "}
                              {formatNumber(ingredient.food.carbs_per_100g)} KH ·{" "}
                              {formatFractionalQuantity(ingredient.quantity)} {ingredient.unit}
                            </span>
                          </div>
                          <div className="recipe-builder-amount">
                            <input
                              defaultValue={formatFractionalQuantity(
                                ingredient.quantity,
                              )}
                              inputMode="decimal"
                              onBlur={(event) => {
                                const nextQuantity = toQuantityNumber(
                                  event.target.value,
                                  ingredient.quantity,
                                );
                                event.target.value =
                                  formatFractionalQuantity(nextQuantity);
                                if (nextQuantity !== normalizeFractionalQuantityValue(ingredient.quantity)) {
                                  onPendingIngredientAmountChange(
                                    ingredient.temp_id,
                                    event.target.value,
                                  );
                                }
                              }}
                              pattern={fractionNumberPattern}
                              title="Zahl oder Bruch, z.B. 2/3"
                            />
                            <span>{ingredient.unit}</span>
                          </div>
                          <button
                            className="recipe-builder-delete"
                            onClick={() =>
                              onDeletePendingIngredient(ingredient.temp_id)
                            }
                            title="Zutat löschen"
                            type="button"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  {ingredientEditorOpen && (
                    <form
                      className="recipe-builder-add-ingredient"
                      onSubmit={(event) =>
                        onIngredientSubmit(draftRecipeIngredientKey, event)
                      }
                    >
                      {ingredientFoodSearch}
                      <label>
                        <span>Menge</span>
                        <input
                          inputMode="decimal"
                          onChange={(event) =>
                            onIngredientFormChange(draftRecipeIngredientKey, {
                              ...ingredientForm,
                              quantity: event.target.value,
                            })
                          }
                          pattern={fractionNumberPattern}
                          required
                          title="Zahl oder Bruch, z.B. 2/3"
                          value={ingredientForm.quantity}
                        />
                      </label>
                      <label>
                        <span>Einheit</span>
                        <select
                          disabled={!selectedIngredientFood}
                          onChange={(event) =>
                            onIngredientFormChange(draftRecipeIngredientKey, {
                              ...ingredientForm,
                              unit: event.target.value,
                            })
                          }
                          required
                          value={ingredientUnit}
                        >
                          <option value="">{selectedIngredientFood ? "Einheit auswählen" : "Zuerst Lebensmittel auswählen"}</option>
                          {ingredientUnits.map((unit) => (
                            <option key={unit} value={unit}>
                              {unit}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button className="button primary" type="submit">
                        <Plus size={16} />
                        Hinzufügen
                      </button>
                    </form>
                  )}
                </>
              ) : (
                <>
                  <div className="recipe-builder-ingredients">
                    {editingRecipe?.ingredients.length === 0 ? (
                      <div className="recipe-builder-empty">Keine Zutaten</div>
                    ) : (
                      editingRecipe?.ingredients.map((ingredient) => (
                        <div className="recipe-builder-ingredient" key={ingredient.id}>
                          <Utensils size={28} />
                          <div>
                            <strong className="food-name-with-emoji">
                              <span aria-hidden="true">
                                {ingredient.food.emoji || defaultFoodEmoji}
                              </span>
                              <span>{ingredient.food.name}</span>
                            </strong>
                            <span>
                              {formatNumber(getIngredientCalories(ingredient, productUnits), 0)}{" "}
                              kcal · {formatNumber(ingredient.food.protein_per_100g)}P{" "}
                              {formatNumber(ingredient.food.fat_per_100g)}F{" "}
                              {formatNumber(ingredient.food.carbs_per_100g)} KH ·{" "}
                              {formatFractionalQuantity(ingredient.quantity)} {ingredient.unit}
                            </span>
                          </div>
                          <div className="recipe-builder-amount">
                            <input
                              defaultValue={formatFractionalQuantity(
                                ingredient.quantity,
                              )}
                              inputMode="decimal"
                              onBlur={(event) => {
                                const nextQuantity = toQuantityNumber(
                                  event.target.value,
                                  ingredient.quantity,
                                );
                                event.target.value =
                                  formatFractionalQuantity(nextQuantity);
                                if (nextQuantity !== normalizeFractionalQuantityValue(ingredient.quantity)) {
                                  onIngredientAmountChange(
                                    ingredient,
                                    event.target.value,
                                  );
                                }
                              }}
                              pattern={fractionNumberPattern}
                              title="Zahl oder Bruch, z.B. 2/3"
                            />
                            <span>{ingredient.unit}</span>
                          </div>
                          <button
                            className="recipe-builder-delete"
                            onClick={() =>
                              onDeleteIngredient(editingRecipe.id, ingredient.id)
                            }
                            title="Zutat löschen"
                            type="button"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  {ingredientEditorOpen && (
                    <form
                      className="recipe-builder-add-ingredient"
                      onSubmit={(event) => onIngredientSubmit(editingRecipeId, event)}
                    >
                      {ingredientFoodSearch}
                      <label>
                        <span>Menge</span>
                        <input
                          inputMode="decimal"
                          onChange={(event) =>
                            onIngredientFormChange(editingRecipeId, {
                              ...ingredientForm,
                              quantity: event.target.value,
                            })
                          }
                          pattern={fractionNumberPattern}
                          required
                          title="Zahl oder Bruch, z.B. 2/3"
                          value={ingredientForm.quantity}
                        />
                      </label>
                      <label>
                        <span>Einheit</span>
                        <select
                          disabled={!selectedIngredientFood}
                          onChange={(event) =>
                            onIngredientFormChange(editingRecipeId, {
                              ...ingredientForm,
                              unit: event.target.value,
                            })
                          }
                          required
                          value={ingredientUnit}
                        >
                          <option value="">{selectedIngredientFood ? "Einheit auswählen" : "Zuerst Lebensmittel auswählen"}</option>
                          {ingredientUnits.map((unit) => (
                            <option key={unit} value={unit}>
                              {unit}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button className="button primary" type="submit">
                        <Plus size={16} />
                        Hinzufügen
                      </button>
                    </form>
                  )}
                </>
              )}
            </section>

            <section className="recipe-builder-section recipe-builder-spices">
              <div className="recipe-builder-section-head">
                <div>
                  <h3>Gewürze</h3>
                  <p>Ohne Bestandsführung</p>
                </div>
                <button
                  className="button secondary"
                  disabled={form.spices.length >= maxRecipeSpices}
                  onClick={() => onFormChange((current) => ({ ...current, spices: [...current.spices, ""] }))}
                  title="Gewürz hinzufügen"
                  type="button"
                >
                  <Plus size={16} />
                  Gewürz hinzufügen
                </button>
              </div>
              {form.spices.map((spice, index) => (
                <div className="recipe-builder-spice-row" key={index}>
                  <input
                    aria-label={`Gewürz ${index + 1}`}
                    autoFocus={spice === ""}
                    maxLength={200}
                    onChange={(event) => {
                      const text = event.target.value;
                      onFormChange((current) => ({
                        ...current,
                        spices: current.spices.map((entry, position) => position === index ? text : entry),
                      }));
                    }}
                    placeholder="z. B. 1 TL Paprikapulver"
                    value={spice}
                  />
                  <button
                    className="icon-button danger"
                    onClick={() => onFormChange((current) => ({
                      ...current,
                      spices: current.spices.filter((_, position) => position !== index),
                    }))}
                    title="Gewürz entfernen"
                    type="button"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </section>

            <section className="recipe-builder-section">
              <h3>Nährwerte</h3>
              <div className="recipe-builder-nutrition-grid">
                {macroMeta.map((macro) => (
                  <article className="recipe-builder-nutrition-card" key={macro.key}>
                    <strong>{macro.label}</strong>
                    <span>
                      {perServingNutrition === null
                        ? "—"
                        : `${formatMacroAmount(perServingNutrition[macro.key], macro.key)} ${macro.unit} pro Portion`}
                    </span>
                    <div className="recipe-builder-meter">
                      <span
                        className={macro.tone}
                        style={{
                          width: `${Math.min(
                            perServingNutrition?.[macro.key] ?? 0,
                            100,
                          )}%`,
                        }}
                      />
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section className="recipe-builder-section">
              <h3>Zubereitung (optional)</h3>
              <div className="recipe-builder-time-grid">
                <label className="recipe-builder-field">
                  <span>Vorbereitungszeit</span>
                  <div className="recipe-builder-suffix-field">
                    <input
                      min="0"
                      onChange={(event) =>
                        onFormChange({
                          ...form,
                          prep_time_minutes: event.target.value,
                        })
                      }
                      type="number"
                      value={form.prep_time_minutes}
                    />
                    <strong>min</strong>
                  </div>
                </label>
                <label className="recipe-builder-field">
                  <span>Garzeit</span>
                  <div className="recipe-builder-suffix-field">
                    <input
                      min="0"
                      onChange={(event) =>
                        onFormChange({
                          ...form,
                          cook_time_minutes: event.target.value,
                        })
                      }
                      type="number"
                      value={form.cook_time_minutes}
                    />
                    <strong>min</strong>
                  </div>
                </label>
              </div>
              <label className="recipe-builder-field">
                <span>Beschreibung</span>
                <textarea
                  maxLength={1500}
                  onChange={(event) =>
                    onFormChange({ ...form, description: event.target.value })
                  }
                  placeholder="Beschreibe das Rezept"
                  value={form.description}
                />
                <small>{form.description.length}/1500</small>
              </label>
              <div className="recipe-builder-section-head">
                <div>
                  <h3>Zubereitungsschritte</h3>
                </div>
                <button
                  className="recipe-builder-round-button"
                  onClick={onRecipeStepAdd}
                  title="Schritt hinzufügen"
                  type="button"
                >
                  <Plus size={28} />
                </button>
              </div>
              <div className="recipe-builder-step-input">
                <textarea
                  onChange={(event) => onRecipeStepDraftChange(event.target.value)}
                  placeholder="Neuen Schritt beschreiben"
                  value={recipeStepDraft}
                />
              </div>
              <div className="recipe-builder-steps">
                {recipeSteps.map((step, index) => (
                  <article className="recipe-builder-step" key={`${step}-${index}`}>
                    <div>
                      <strong>Schritt {index + 1}</strong>
                      <p>{step}</p>
                    </div>
                    <button
                      className="recipe-builder-delete"
                      onClick={() => onRecipeStepRemove(index)}
                      title="Schritt löschen"
                      type="button"
                    >
                      <Trash2 size={18} />
                    </button>
                  </article>
                ))}
              </div>
            </section>

            <div className="recipe-builder-footer">
              <button className="button secondary" onClick={onCloseEditor} type="button">
                Abbrechen
              </button>
              {editingRecipeId !== null && (
                <button
                  className="button danger"
                  onClick={() => onDeleteRecipe(editingRecipeId)}
                  type="button"
                >
                  <Trash2 size={16} />
                  Rezept löschen
                </button>
              )}
              <button
                className="button primary"
                onClick={(event) => onSubmit(event as unknown as FormEvent)}
                type="button"
              >
                {editingRecipeId === null ? "Rezept anlegen" : "Rezept speichern"}
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="recipes-page">
      {recipeImportOpen && <RecipeImportDialog onClose={closeRecipeImport} onImported={onRecipesImported} />}
      <section className="section wide">
        <div className="section-header">
          <div>
            <p className="eyebrow">
              {visibleRecipes.length} von {recipes.length} {title === "Rezepte" ? "Rezepten" : "Gerichten"}
            </p>
            <h2>{title}</h2>
          </div>
          {canImportRecipes && (
            <button className="button secondary" onClick={() => setRecipeImportOpen(true)} type="button">
              <Upload size={16} />
              Rezepte importieren
            </button>
          )}
          <button className="button primary" onClick={onCreateRecipe} type="button">
            <Plus size={16} />
            Gericht erstellen
          </button>
        </div>
        {transferMessage && <p className="database-import-hint" role="status">{transferMessage}</p>}
        <RecipeFilters
          bounds={recipeFilterBounds}
          onChange={setRecipeFilters}
          onReset={() => setRecipeFilters(initialRecipeFilters)}
          sortControl={(
            <label>
              <span>Sortierung</span>
              <select onChange={(event) => setRecipeSort(event.target.value as RecipeSort)} value={recipeSort}>
                <option value="name">Name</option>
                <option value="tag">Tag</option>
                <option value="servings">Portionen</option>
                <option value="calories">Kalorien aufsteigend</option>
                <option value="calories-desc">Kalorien absteigend</option>
              </select>
            </label>
          )}
          tags={recipeTags}
          value={recipeFilters}
        />
        <div className="recipe-grid">
          {recipes.length === 0 ? (
            <EmptyState label="Keine Gerichte vorhanden" />
          ) : visibleRecipes.length === 0 ? (
            <EmptyState label="Keine Gerichte für diese Filter vorhanden" />
          ) : (
            visibleRecipes.map((recipe) => {
              const caloriesPerServing = recipeCaloriesById.get(recipe.id) ?? 0;
              const duration = recipeDurationMinutes(recipe);
              return (
                <article className="recipe-card" key={recipe.id}>
                  <RecipeImage
                    alt={`${recipe.name} Bild`}
                    className="recipe-card-image"
                    path={recipe.image_path}
                  />
                  <div className="recipe-head">
                    <div className="recipe-summary">
                      <div className="recipe-card-heading">
                        <h3 className="recipe-title-with-emoji">
                          <span aria-hidden="true">
                            {recipe.emoji || defaultRecipeEmoji}
                          </span>
                          <span>{recipe.name}</span>
                        </h3>
                        {onExportRecipe && (
                          <button
                            aria-label={`Gericht ${recipe.name} exportieren`}
                            className="icon-button compact recipe-export-button"
                            disabled={transferBusy}
                            onClick={() => onExportRecipe(recipe)}
                            title="Gericht exportieren"
                            type="button"
                          >
                            <Download size={16} />
                          </button>
                        )}
                      </div>
                      <span className="recipe-card-meta">
                        <span>{formatFractionalQuantity(recipe.servings)} Portionen</span>
                        <span>{formatNumber(caloriesPerServing, 0)} kcal / Portion</span>
                        {recipe.prep_time_minutes != null && (
                          <span>{formatNumber(recipe.prep_time_minutes, 0)} min Vorbereitung</span>
                        )}
                        {duration !== null && <span>{formatNumber(duration, 0)} min gesamt</span>}
                      </span>
                      {(recipe.tags ?? []).length > 0 && (
                        <div className="recipe-tags">
                          {(recipe.tags ?? []).map((tag) => (
                            <span key={tag}>{tag}</span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="recipe-actions">
                      <button
                        className="button secondary recipe-edit-button"
                        onClick={() => onEditRecipe(recipe)}
                        title="Gericht bearbeiten"
                        type="button"
                      >
                        <Pencil size={16} />
                        Bearbeiten
                      </button>
                      <button
                        className="button secondary"
                        disabled={transferBusy}
                        onClick={() => onDuplicateRecipe(recipe.id)}
                        title="Gericht duplizieren"
                        type="button"
                      >
                        <Copy size={16} />
                        Duplizieren
                      </button>
                      <button
                        className="button secondary"
                        onClick={() => openPreparingRecipe(recipe.id)}
                        type="button"
                      >
                        <Utensils size={16} />
                        Zubereiten
                      </button>
                      <button
                        className="button secondary"
                        onClick={() => onCalculate(recipe.id)}
                        type="button"
                      >
                        <BarChart3 size={16} />
                        Nährwerte
                      </button>
                    </div>
                  </div>
                  {recipeNutrition[recipe.id] && (
                    <div className="nutrition-mini">
                      {macroMeta.map((macro) => (
                        <Stat
                          key={macro.key}
                          label={macro.label}
                          value={formatMacroAmount(
                            recipeNutrition[recipe.id].per_serving[macro.key],
                            macro.key,
                          )}
                        />
                      ))}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </section>
      {preparingRecipe && (
        <ModalBackdrop
          className="modal-backdrop prepare-backdrop"
          onClose={() => setPreparingRecipeId(null)}
          role="presentation"
        >
          <section className="prepare-panel" role="dialog" aria-modal="true">
            <div className="prepare-header">
              <div>
                <p className="eyebrow">
                  {formatFractionalQuantity(preparingRecipe.servings)} Portionen
                </p>
                <h2 className="recipe-title-with-emoji">
                  <span aria-hidden="true">
                    {preparingRecipe.emoji || defaultRecipeEmoji}
                  </span>
                  <span>{preparingRecipe.name}</span>
                </h2>
              </div>
              <button
                className="icon-button"
                onClick={() => setPreparingRecipeId(null)}
                title="Schliessen"
                type="button"
              >
                <X size={18} />
              </button>
            </div>

            <RecipeImage
              alt={`${preparingRecipe.name} Bild`}
              className="prepare-image"
              path={preparingRecipe.image_path}
            />

            <section className="prepare-section">
              <h3>Beschreibung</h3>
              {preparingRecipe.description ? (
                <p>{preparingRecipe.description}</p>
              ) : (
                <p className="muted-line">Keine Beschreibung hinterlegt</p>
              )}
            </section>

            <section className="prepare-section">
              <h3>Benoetigt</h3>
              {preparingRecipe.ingredients.length === 0 ? (
                <p className="muted-line">Keine Zutaten hinterlegt</p>
              ) : (
                <div className="prepare-ingredient-list">
                  {preparingRecipe.ingredients.map((ingredient) => (
                    <div className="prepare-ingredient-row" key={ingredient.id}>
                      <span>{ingredient.food.name}</span>
                      <strong>
                        {formatFractionalQuantity(ingredient.quantity)} {ingredient.unit}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
              {preparingSpices.length > 0 && (
                <div className="prepare-spices">
                  <h4>Gewürze</h4>
                  <ul className="prepare-spice-list">
                    {preparingSpices.map((spice, index) => <li key={index}>{spice}</li>)}
                  </ul>
                </div>
              )}
              <div className="prepare-stock-actions">
                <button
                  className="button primary"
                  disabled={
                    preparingRecipe.ingredients.length === 0 ||
                    preparingInventoryRecipeId !== null ||
                    shoppingSyncingRecipeId !== null ||
                    preparingShoppingChoice ||
                    preparingSubrecipeChoice !== null
                  }
                  onClick={() => void prepareInventoryRecipe(preparingRecipe.id)}
                  type="button"
                >
                  <Utensils size={16} />
                  {preparingShoppingSyncing
                    ? "Einkaufsliste wird geschrieben"
                    : preparingInventoryBusy
                      ? "Zubereitung läuft"
                      : "Gericht zubereiten"}
                </button>
              </div>
              {preparingSubrecipeChoice && (
                <div className="prepare-stock-result prepare-subrecipe-choice" role="group" aria-label="Teilgerichte zubereiten">
                  <strong>Sollen fehlende Teilgerichte direkt zubereitet werden?</strong>
                  <p className="muted-line">{preparingSubrecipeChoice.subrecipes.map((recipe) => recipe.recipe_name).join(", ")}</p>
                  <div className="prepare-stock-actions">
                    <button className="button secondary" onClick={() => setSubrecipeChoice(null)} type="button">
                      Abbrechen
                    </button>
                    <button className="button secondary" onClick={() => void prepareInventoryRecipe(preparingRecipe.id, false)} type="button">
                      Vorhandenen Bestand verwenden
                    </button>
                    <button className="button primary" onClick={() => void prepareInventoryRecipe(preparingRecipe.id, true)} type="button">
                      Fehlende Teilgerichte direkt zubereiten
                    </button>
                  </div>
                </div>
              )}
              {preparingMessage && (
                <div className="prepare-stock-result missing" role="alert">
                  <div className="prepare-stock-result-head">
                    <AlertTriangle size={18} />
                    <strong>{preparingMessage}</strong>
                  </div>
                </div>
              )}
              {preparingShoppingChoice && (
                <div className="prepare-stock-result prepare-shopping-choice" role="group" aria-label="Zutaten auf die Einkaufsliste setzen">
                  <strong>Was soll auf die Einkaufsliste?</strong>
                  <div className="prepare-stock-actions">
                    <button className="button secondary" disabled={preparingShoppingSyncing}
                      onClick={() => setShoppingChoiceRecipeId(null)} type="button">
                      Abbrechen
                    </button>
                    <button className="button secondary" disabled={preparingShoppingSyncing}
                      onClick={() => void syncPreparingRecipeShoppingList(preparingRecipe.id, "all")} type="button">
                      Alle Zutaten
                    </button>
                    <button className="button primary" disabled={preparingShoppingSyncing}
                      onClick={() => void syncPreparingRecipeShoppingList(preparingRecipe.id, "missing")} type="button">
                      Nur fehlende Zutaten
                    </button>
                  </div>
                </div>
              )}
              {preparingResult && (
                <div className="prepare-stock-result complete">
                  <div className="prepare-stock-result-head">
                    <CheckCircle2 size={18} />
                    <strong>
                      {formatFractionalQuantity(preparingResult.prepared_quantity)}{" "}
                      {preparingResult.prepared_unit} eingelagert
                    </strong>
                  </div>
                  <div className="prepare-stock-missing-list">
                    {preparingResult.consumed.map((item) => (
                      <div
                        className="prepare-stock-missing-row"
                        key={`${item.food_id}-${item.unit}`}
                      >
                        <span>{item.name}</span>
                        <strong>
                          -{formatFractionalQuantity(item.quantity)} {item.unit}
                        </strong>
                        <small>verbraucht</small>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {preparingResult && preparingSchedulePortions > 0 && (
                <div className="prepare-plan-actions">
                  <button
                    className="button secondary"
                    onClick={() => setPreparedPlanOpen(true)}
                    type="button"
                  >
                    <CalendarDays size={16} />
                    Portionen einplanen
                  </button>
                </div>
              )}
              {plannedServingCount > 0 && (
                <div className="prepare-schedule-message" role="status">
                  {plannedServingCount === 1 ? "1 Portion" : `${plannedServingCount} Portionen`} im Mealprep-Kalender geplant.
                </div>
              )}
              {preparingShoppingSyncResult && (
                <div
                  className={`prepare-stock-result ${preparingHasShortage ? "missing" : "complete"}`}
                  role="status"
                >
                  <div className="prepare-stock-result-head">
                    {preparingHasShortage ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
                    <strong>
                      {preparingShoppingSyncResult.items.length > 0
                        ? preparingShoppingSyncResult.mode === "all" ? "Alle Zutaten auf der Einkaufsliste" : "Fehlende Zutaten auf der Einkaufsliste"
                        : preparingNeedsSubrecipes ? "Einzelzutaten sind vorhanden" : "Bestand reicht aus"}
                    </strong>
                  </div>
                  {preparingShoppingSyncResult.items.length > 0 && (
                    <div className="prepare-stock-missing-list">
                      {preparingShoppingSyncResult.items.map((item) => (
                        <div
                          className="prepare-stock-missing-row"
                          key={`${item.food_id}-${item.unit}`}
                        >
                          <span>{item.name}</span>
                          <strong>
                            {formatFractionalQuantity(item.shopping_item.quantity)}{" "}
                            {item.shopping_item.unit}
                          </strong>
                          <small>{formatRecipeShoppingAction(item.action)}</small>
                        </div>
                      ))}
                    </div>
                  )}
                  {preparingNeedsSubrecipes && <p>Wähle beim Zubereiten aus, ob fehlende Teilgerichte direkt mit zubereitet werden sollen.</p>}
                </div>
              )}
            </section>

            <section className="prepare-section">
              <h3>Schritte</h3>
              {preparingSteps.length === 0 ? (
                <p className="muted-line">Keine Schritte hinterlegt</p>
              ) : (
                <div className="prepare-steps">
                  {preparingSteps.map((step, index) => (
                    <article className="prepare-step" key={`${step}-${index}`}>
                      <strong>Schritt {index + 1}</strong>
                      <p>{step}</p>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </section>
        </ModalBackdrop>
      )}
      {preparedPlanOpen && preparingRecipe && preparingResult && (
        <PreparedMealPlanDialog
          mealLogs={mealLogs}
          onClose={() => setPreparedPlanOpen(false)}
          onSave={async (startDate, slots) => {
            const count = await onSchedulePreparedRecipeServings(preparingResult, startDate, slots);
            setPlannedServingCount((current) => current + count);
            setPreparedPlanOpen(false);
          }}
          portions={preparingSchedulePortions}
          recipeName={preparingRecipe.name}
          userId={userId}
        />
      )}
    </div>
  );
}

function NutritionPage({
  editingMealLogId,
  foods,
  form,
  inventory,
  mealLogs,
  nutrition,
  editingWeightEntryId,
  onCancelEdit,
  onCancelWeightEdit,
  onDateChange,
  onDelete,
  onDeleteWeightEntry,
  onDeductMealLogInventory,
  onEdit,
  onEditWeightEntry,
  onFormChange,
  onMealPrepChange,
  onTransfer,
  onSubmit,
  onWeightFormChange,
  onWeightSubmit,
  productUnits,
  recipes,
  selectedDate,
  userId,
  weightEntries,
  weightForm,
}: {
  editingMealLogId: number | null;
  foods: Food[];
  form: MealForm;
  inventory: InventoryItem[];
  mealLogs: MealLog[];
  nutrition: NutritionDay;
  editingWeightEntryId: number | null;
  onCancelEdit: () => void;
  onCancelWeightEdit: () => void;
  onDateChange: (value: string) => void;
  onDelete: (mealLogId: number) => Promise<boolean>;
  onDeleteWeightEntry: (id: number) => void;
  onDeductMealLogInventory: (mealLogId: number) => Promise<boolean> | boolean;
  onEdit: (mealLog: MealLog) => void;
  onEditWeightEntry: (entry: WeightEntry) => void;
  onFormChange: (value: MealForm) => void;
  onMealPrepChange: (
    date: string,
    slotId: MealPrepSlotKey,
    value: string,
  ) => Promise<void> | void;
  onTransfer: (mealLog: MealLog, date: string, time: string, mode: MealLogTransferMode) => Promise<boolean>;
  onSubmit: (event?: FormEvent, booking?: { deductInventory: boolean; bookingKey: string }) => Promise<boolean> | boolean;
  onWeightFormChange: (value: WeightForm) => void;
  onWeightSubmit: (event: FormEvent) => void;
  productUnits: ProductUnit[];
  recipes: Recipe[];
  selectedDate: string;
  userId: number;
  weightEntries: WeightEntry[];
  weightForm: WeightForm;
}) {
  const [draggedMealLogId, setDraggedMealLogId] = useState<number | null>(null);
  const [revealedMealLogId, setRevealedMealLogId] = useState<number | null>(null);
  const [deletingMealLogId, setDeletingMealLogId] = useState<number | null>(null);
  const [selectedMealLogId, setSelectedMealLogId] = useState<number | null>(null);
  const [transferMode, setTransferMode] = useState<MealLogTransferMode | null>(null);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const addSheetRef = useRef<HTMLElement | null>(null);
  const nutritionSwipeStart = useRef<{ x: number; y: number; mealLogId: number | null } | null>(null);
  const scannerReturnMode = useRef<"search" | "details">("search");
  const mealSavePending = useRef(false);
  const mealBookingAttempt = useRef<{ signature: string; key: string } | null>(null);
  const [mealSaving, setMealSaving] = useState(false);
  const [toolMenuOpen, setToolMenuOpen] = useState(false);
  const [activeTool, setActiveTool] = useState<"mealprep" | "weight" | null>(
    null,
  );
  const [sheetMode, setSheetMode] = useState<"search" | "scanner" | "details">("search");
  const [nutritionSearch, setNutritionSearch] = useState("");
  const [barcodeFoodOverride, setBarcodeFoodOverride] = useState<Food | null>(
    null,
  );
  const [barcodeInventoryItems, setBarcodeInventoryItems] = useState<
    InventoryItemSummary[]
  >([]);
  const dayMealLogs = useMemo(
    () =>
      mealLogs
        .filter(
          (mealLog) =>
            getMealLogDate(mealLog) === selectedDate &&
            (mealLog.user_id === null ||
              mealLog.user_id === undefined ||
              mealLog.user_id === nutrition.user_id),
        )
        .sort(
          (first, second) =>
            new Date(first.eaten_at).getTime() - new Date(second.eaten_at).getTime(),
        ),
    [mealLogs, nutrition.user_id, selectedDate],
  );
  const selectedMealLog = dayMealLogs.find((mealLog) => mealLog.id === selectedMealLogId);
  const mealLogsBySlot = useMemo(() => {
    const groups = new Map<number, MealLog[]>();

    for (const mealLog of dayMealLogs) {
      const slot = timeValueToSlot(getMealLogTime(mealLog), 18);
      const logs = groups.get(slot) ?? [];
      logs.push(mealLog);
      groups.set(slot, logs);
    }

    return groups;
  }, [dayMealLogs]);
  // Keep the usual timeline compact and extend it when a day contains an earlier or later entry.
  const loggedSlots = Array.from(mealLogsBySlot.keys());
  const timelineStartSlot = Math.min(12, ...loggedSlots.map((slot) => slot - slot % 2));
  const timelineEndSlot = Math.max(44, ...loggedSlots);
  const timelineSlots = Array.from(
    { length: timelineEndSlot - timelineStartSlot + 1 },
    (_, index) => timelineStartSlot + index,
  );
  const hourSlots = timelineSlots.filter((slot) => slot % 2 === 0);
  const draggedMealLog =
    draggedMealLogId === null
      ? null
      : mealLogs.find((mealLog) => mealLog.id === draggedMealLogId) ?? null;
  const today = getLocalDate();
  const yesterday = getLocalDate(addDays(dateFromLocalValue(today), -1));
  const dateTitle =
    selectedDate === today
      ? "Heute"
      : selectedDate === yesterday
        ? "Gestern"
        : formatDate(selectedDate);
  const sheetDateTitle = form.date && form.date !== selectedDate ? formatDate(form.date) : dateTitle;
  const weekDates = useMemo(() => weekGridDates(selectedDate), [selectedDate]);
  const selectedFood =
    form.kind === "food"
      ? foods.find((food) => String(food.id) === form.target_id) ??
        (barcodeFoodOverride &&
        String(barcodeFoodOverride.id) === form.target_id
          ? barcodeFoodOverride
          : null)
      : null;
  const selectedRecipe =
    form.kind === "recipe"
      ? recipes.find((recipe) => String(recipe.id) === form.target_id) ?? null
      : null;
  const selectedTargetName =
    selectedFood?.name ??
    selectedRecipe?.name ??
    (form.kind === "quick"
      ? form.quick_name.trim() || "Quick-Add"
      : "Lebensmittel auswaehlen");
  const selectedFoodQuantity = selectedFood && sheetMode === "details"
    ? formatAdditionalFoodQuantity(selectedFood, form.quantity, form.unit, productUnits)
    : null;

  function emptyNutritionValues(): MacroValues {
    return { calories: 0, protein: 0, fat: 0, carbs: 0 };
  }

  function quickCaloriesFromMacros(protein: number, fat: number, carbs: number) {
    return protein * 4 + fat * 9 + carbs * 4;
  }

  function getQuickFormMacros(): MacroValues {
    const protein = optionalNumber(form.quick_protein) ?? 0;
    const fat = optionalNumber(form.quick_fat) ?? 0;
    const carbs = optionalNumber(form.quick_carbs) ?? 0;
    const estimatedCalories = quickCaloriesFromMacros(protein, fat, carbs);
    return {
      calories: optionalNumber(form.quick_calories) ?? estimatedCalories,
      protein,
      fat,
      carbs,
    };
  }

  function getQuickMealLogMacros(mealLog: MealLog): MacroValues {
    return {
      calories: mealLog.quick_calories ?? 0,
      protein: mealLog.quick_protein ?? 0,
      fat: mealLog.quick_fat ?? 0,
      carbs: mealLog.quick_carbs ?? 0,
    };
  }

  function getFoodLogMacros(food: Food, quantity: number, unit: string): MacroValues {
    const grams = foodQuantityToGrams(food, quantity, unit, productUnits);
    const factor = grams / 100;
    return {
      calories: food.calories_per_100g * factor,
      protein: food.protein_per_100g * factor,
      fat: food.fat_per_100g * factor,
      carbs: food.carbs_per_100g * factor,
    };
  }

  function getRecipeLogMacros(
    recipe: Recipe,
    quantity: number,
    unit: string,
  ): MacroValues {
    const normalizedQuantity = normalizeFractionalQuantityValue(quantity);
    const preview = getIngredientMacroPreview(
      recipe.ingredients,
      recipe.servings || 1,
      productUnits,
    );
    const base =
      unit.toLowerCase() === "recipe" ? preview.total : preview.per_serving;
    return {
      calories: base.calories * normalizedQuantity,
      protein: base.protein * normalizedQuantity,
      fat: base.fat * normalizedQuantity,
      carbs: base.carbs * normalizedQuantity,
    };
  }

  function getMealLogMacros(mealLog: MealLog) {
    if (mealLog.quick_add_name) {
      return getQuickMealLogMacros(mealLog);
    }
    if (mealLog.food) {
      return getFoodLogMacros(mealLog.food as Food, mealLog.quantity, mealLog.unit);
    }
    const recipe = mealLog.recipe_id
      ? recipes.find((item) => item.id === mealLog.recipe_id)
      : null;
    return recipe
      ? getRecipeLogMacros(recipe, mealLog.quantity, mealLog.unit)
      : emptyNutritionValues();
  }

  function formatMacroLine(values: MacroValues) {
    return `${formatNumber(values.calories, 0)}kcal ${formatNumber(
      values.protein,
      0,
    )}P ${formatNumber(values.fat, 0)}F ${formatNumber(values.carbs, 0)}C`;
  }

  function addMacroValues(total: MacroValues, values: MacroValues) {
    total.calories += values.calories;
    total.protein += values.protein;
    total.fat += values.fat;
    total.carbs += values.carbs;
  }

  function mealLogsForHourSlot(slot: number) {
    return [
      ...(mealLogsBySlot.get(slot) ?? []),
      ...(mealLogsBySlot.get(slot + 1) ?? []),
    ].sort(
      (first, second) =>
        new Date(first.eaten_at).getTime() - new Date(second.eaten_at).getTime(),
    );
  }

  function getMealLogTotals(logs: MealLog[]) {
    const total = emptyNutritionValues();
    for (const mealLog of logs) {
      addMacroValues(total, getMealLogMacros(mealLog));
    }
    return total;
  }

  function macroProgress(key: keyof MacroValues) {
    return `${clampPercent(nutrition.percentages[key])}%`;
  }

  function macroShareLabel(key: keyof MacroValues, values: MacroValues) {
    if (key === "calories" || values.calories <= 0) {
      return null;
    }
    const macroCalories =
      key === "fat" ? values.fat * 9 : values[key] * 4;
    return `${formatNumber((macroCalories / values.calories) * 100, 0)}%`;
  }

  const selectedTargetMacros =
    form.kind === "quick"
      ? getQuickFormMacros()
      : selectedFood
        ? getFoodLogMacros(selectedFood, toQuantityNumber(form.quantity, 1), form.unit)
        : selectedRecipe
          ? getRecipeLogMacros(selectedRecipe, toQuantityNumber(form.quantity, 1), form.unit)
          : emptyNutritionValues();
  const quickEstimatedCalories = quickCaloriesFromMacros(
    optionalNumber(form.quick_protein) ?? 0,
    optionalNumber(form.quick_fat) ?? 0,
    optionalNumber(form.quick_carbs) ?? 0,
  );
  const inventoryDeductionPlan =
    editingMealLogId === null && form.kind === "food" && selectedFood
      ? getInventoryDeductionPlan(
          selectedFood,
          toQuantityNumber(form.quantity, 1),
          form.unit,
        )
      : [];
  const inventoryDeductionSummary = inventoryDeductionPlan
    .map(
      ({ amount, inventoryItem }) =>
        `${formatFractionalQuantity(amount)} ${inventoryItem.unit}`,
    )
    .join(", ");
  const canAddAndDeduct = inventoryDeductionPlan.length > 0;
  const weekCalorieTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    const visibleDates = new Set(weekDates.map((date) => getLocalDate(date)));

    for (const mealLog of mealLogs) {
      const dateValue = getMealLogDate(mealLog);
      const belongsToUser =
        mealLog.user_id === null ||
        mealLog.user_id === undefined ||
        mealLog.user_id === nutrition.user_id;

      if (!belongsToUser || !visibleDates.has(dateValue)) {
        continue;
      }

      totals[dateValue] = (totals[dateValue] ?? 0) + getMealLogMacros(mealLog).calories;
    }

    return totals;
  }, [mealLogs, nutrition.user_id, productUnits, recipes, weekDates]);
  const calorieGoal = Math.max(nutrition.goals.calories, 1);

  function dayCalorieProgress(dateValue: string) {
    return clampPercent(((weekCalorieTotals[dateValue] ?? 0) / calorieGoal) * 100);
  }

  const filteredFoods = foods
    .filter((food) => foodMatchesSearch(food, nutritionSearch))
    .slice(0, 8);
  const filteredRecipes = recipes
    .filter((recipe) =>
      `${recipe.name} ${(recipe.tags ?? []).join(" ")}`
        .toLowerCase()
        .includes(nutritionSearch.toLowerCase()),
    )
    .slice(0, 8);

  function openBarcodeScanner() {
    if (sheetMode === "scanner") return;
    scannerReturnMode.current = addSheetOpen ? sheetMode : "search";
    setAddSheetOpen(true);
    setSheetMode("scanner");
  }

  useLayoutEffect(() => {
    if (sheetMode === "scanner") addSheetRef.current?.scrollTo(0, 0);
  }, [sheetMode]);

  function applyBarcodeLookup(result: FoodBarcodeLookup) {
    const food = result.food;
    const unit = productUnitNameForFood(food, productUnits);
    setBarcodeFoodOverride(food);
    setBarcodeInventoryItems(result.inventory_items ?? []);
    onFormChange({
      ...form,
      kind: "food",
      target_id: String(food.id),
      quantity: unit === "g" ? "100" : "1",
      unit,
    });
    setNutritionSearch("");
    setSheetMode("details");
  }

  function matchingInventoryItemsForFood(food: Food) {
    const items = new Map<number, DeductableInventoryItem>();
    for (const item of barcodeInventoryItems) {
      if (item.quantity > 0 && item.food_id === food.id) {
        items.set(item.id, item);
      }
    }
    for (const item of inventory) {
      const matchesFood = item.food_id === food.id;
      const matchesBarcode = item.food_id == null && Boolean(item.barcode && foodBarcodes(food).includes(item.barcode));
      if ((matchesFood || matchesBarcode) && item.quantity > 0) {
        items.set(item.id, item);
      }
    }
    return Array.from(items.values()).sort((first, second) => {
      const firstExpiry = "expiry_date" in first ? first.expiry_date ?? "" : "";
      const secondExpiry = "expiry_date" in second ? second.expiry_date ?? "" : "";
      return firstExpiry.localeCompare(secondExpiry) || first.id - second.id;
    });
  }

  function getInventoryDeductionPlan(
    food: Food,
    quantity: number,
    unit: string,
  ): InventoryDeduction[] {
    const candidates = matchingInventoryItemsForFood(food);
    let remainingGrams = foodQuantityToGrams(food, quantity, unit, productUnits);
    const deductions: InventoryDeduction[] = [];

    if (!Number.isFinite(remainingGrams) || remainingGrams <= 0) {
      return deductions;
    }

    for (const inventoryItem of candidates) {
      if (remainingGrams <= 0.000001) {
        break;
      }

      const snapshotGrams = inventorySnapshotGramsPerUnit(
        inventoryItem,
        productUnits.find((unit) => unit.id === food.product_unit_id)?.name ?? "",
        food.conversions ?? [],
      );
      const rawAmount = snapshotGrams !== null
        ? remainingGrams / snapshotGrams
        : foodQuantityFromGrams(food, remainingGrams, inventoryItem.unit, productUnits);
      const amount = Math.min(
        normalizeFractionalQuantityValue(rawAmount),
        inventoryItem.quantity,
      );
      const consumedGrams = snapshotGrams !== null
        ? amount * snapshotGrams
        : foodQuantityToGrams(food, amount, inventoryItem.unit, productUnits);

      if (
        !Number.isFinite(amount) ||
        !Number.isFinite(consumedGrams) ||
        amount <= 0 ||
        consumedGrams <= 0
      ) {
        continue;
      }

      deductions.push({ amount, inventoryItem });
      remainingGrams = Math.max(0, remainingGrams - consumedGrams);
    }

    return remainingGrams <= 0.000001 ? deductions : [];
  }

  useEffect(() => {
    if (editingMealLogId !== null) {
      setRevealedMealLogId(null);
      setSelectedMealLogId(null);
      setAddSheetOpen(true);
      setSheetMode("details");
    }
  }, [editingMealLogId]);

  useEffect(() => {
    setRevealedMealLogId(null);
    setSelectedMealLogId(null);
    setTransferMode(null);
  }, [selectedDate, userId]);

  function openFoodSearch(slot?: number) {
    setBarcodeFoodOverride(null);
    setBarcodeInventoryItems([]);
    setNutritionSearch("");
    onFormChange({
      ...form,
      kind: "food",
      target_id: "",
      quantity: "1",
      unit: "g",
      date: "",
      time: slot === undefined ? form.time : timeSlotLabel(slot),
    });
    setSheetMode("search");
    setAddSheetOpen(true);
  }

  function openAddAt(slot: number) {
    openFoodSearch(slot);
  }

  function dropMealLog(slot: number) {
    if (!draggedMealLog) {
      return;
    }
    void onTransfer(draggedMealLog, selectedDate, timeSlotLabel(slot), "move");
    setDraggedMealLogId(null);
  }

  function startNutritionSwipe(event: ReactTouchEvent<HTMLElement>) {
    const touch = event.touches[0];
    if (event.touches.length !== 1 || !touch) {
      nutritionSwipeStart.current = null;
      return;
    }
    const row = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-meal-log-id]") : null;
    const mealLogId = row ? Number(row.dataset.mealLogId) : null;
    nutritionSwipeStart.current = { x: touch.clientX, y: touch.clientY, mealLogId };
    if (mealLogId !== revealedMealLogId) setRevealedMealLogId(null);
  }

  function finishNutritionSwipe(event: ReactTouchEvent<HTMLElement>) {
    const start = nutritionSwipeStart.current;
    nutritionSwipeStart.current = null;
    if (!start || event.changedTouches.length !== 1) return;

    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (
      start.mealLogId !== null && Math.hypot(dx, dy) < 12 &&
      event.target instanceof Element && event.target.closest(".nutrition-swipe-delete")
    ) {
      event.preventDefault();
      void deleteRevealedMealLog(start.mealLogId);
      return;
    }
    if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.35) return;

    event.preventDefault();
    if (start.mealLogId !== null && dx > 0) {
      setRevealedMealLogId(start.mealLogId);
      return;
    }
    if (start.mealLogId !== null && start.mealLogId === revealedMealLogId) {
      setRevealedMealLogId(null);
      return;
    }
    onDateChange(moveCalendarView(selectedDate, "day", dx < 0 ? 1 : -1));
  }

  async function deleteRevealedMealLog(id: number) {
    if (deletingMealLogId !== null) return;
    setDeletingMealLogId(id);
    try {
      if (await onDelete(id)) {
        setSelectedMealLogId((current) => current === id ? null : current);
        setRevealedMealLogId((current) => current === id ? null : current);
      }
    } finally {
      setDeletingMealLogId(null);
    }
  }

  function selectMealLog(id: number) {
    setRevealedMealLogId(null);
    setSelectedMealLogId((current) => current === id ? null : id);
  }

  function chooseFood(food: Food) {
    const unit = productUnitNameForFood(food, productUnits);
    setBarcodeFoodOverride(null);
    setBarcodeInventoryItems([]);
    onFormChange({
      ...form,
      kind: "food",
      target_id: String(food.id),
      quantity: unit === "g" ? "100" : "1",
      unit,
    });
    setSheetMode("details");
  }

  function chooseRecipe(recipe: Recipe) {
    setBarcodeFoodOverride(null);
    setBarcodeInventoryItems([]);
    onFormChange({
      ...form,
      kind: "recipe",
      target_id: String(recipe.id),
      quantity: "1",
      unit: "serving",
    });
    setSheetMode("details");
  }

  function chooseQuickAdd() {
    setBarcodeFoodOverride(null);
    setBarcodeInventoryItems([]);
    onFormChange({
      ...form,
      kind: "quick",
      target_id: "",
      quantity: "1",
      unit: "quick",
    });
    setSheetMode("details");
  }

  function closeAddSheet() {
    if (mealSavePending.current) return;
    setAddSheetOpen(false);
    setSheetMode("search");
    setNutritionSearch("");
    if (editingMealLogId !== null) {
      onCancelEdit();
    }
  }

  async function submitFromSheet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mealSavePending.current) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const deductInventory = submitter?.dataset.action === "add-and-deduct";
    if (deductInventory && !canAddAndDeduct) return;
    const signature = JSON.stringify({ form, selectedDate, userId, editingMealLogId, deductInventory });
    if (mealBookingAttempt.current?.signature !== signature) {
      mealBookingAttempt.current = { signature, key: newBookingKey() };
    }
    mealSavePending.current = true;
    setMealSaving(true);
    try {
      const saved = await onSubmit(undefined, { deductInventory, bookingKey: mealBookingAttempt.current.key });
      if (!saved) return;
      mealBookingAttempt.current = null;
      setAddSheetOpen(false);
      setSheetMode("search");
      setNutritionSearch("");
    } finally {
      mealSavePending.current = false;
      setMealSaving(false);
    }
  }

  const barcodePill = (
    <button
      aria-label="Barcode scannen"
      className="nutrition-barcode-pill"
      disabled={mealSaving}
      onClick={openBarcodeScanner}
      onMouseDown={(event) => event.preventDefault()}
      type="button"
    >
      <ScanBarcode size={24} />
      <span>EAN</span>
    </button>
  );

  return (
    <div className="nutrition-food-log">
      <section
        className="nutrition-log-shell"
        onTouchCancel={() => { nutritionSwipeStart.current = null; }}
        onTouchEnd={finishNutritionSwipe}
        onTouchStart={startNutritionSwipe}
      >
        <div className="nutrition-log-header">
          <div className="nutrition-log-nav">
            <button
              className="nutrition-icon-button"
              onClick={() => onDateChange(moveCalendarView(selectedDate, "day", -1))}
              title="Vorheriger Tag"
              type="button"
            >
              <ChevronLeft size={28} />
            </button>
            <h2>{dateTitle}</h2>
            <button
              className="nutrition-icon-button"
              onClick={() => onDateChange(moveCalendarView(selectedDate, "day", 1))}
              title="Naechster Tag"
              type="button"
            >
              <ChevronRight size={28} />
            </button>
            <button
              className="nutrition-icon-button nutrition-tools-button"
              onClick={() => setToolMenuOpen(true)}
              title="Tools"
              type="button"
            >
              <Menu size={24} />
            </button>
          </div>
          <div className="nutrition-week-strip">
            {weekDates.map((date) => {
              const dateValue = getLocalDate(date);
              const consumedCalories = weekCalorieTotals[dateValue] ?? 0;
              const progress = dayCalorieProgress(dateValue);
              return (
                <button
                  className={dateValue === selectedDate ? "active" : ""}
                  key={dateValue}
                  onClick={() => onDateChange(dateValue)}
                  style={
                    {
                      "--day-progress": `${progress}%`,
                    } as CSSProperties
                  }
                  title={`${formatNumber(consumedCalories, 0)} von ${formatNumber(
                    nutrition.goals.calories,
                    0,
                  )} kcal`}
                  type="button"
                >
                  <span>
                    {new Intl.DateTimeFormat("de-DE", { weekday: "short" })
                      .format(date)
                      .slice(0, 1)}
                  </span>
                  <strong>{date.getDate()}</strong>
                </button>
              );
            })}
          </div>
          <div className="nutrition-macro-strip">
            {macroMeta.map((macro) => (
              <article className={macro.tone} key={macro.key}>
                <strong>
                  {macro.key === "calories"
                    ? formatNumber(nutrition.remaining[macro.key], 0)
                    : `${macro.label.slice(0, 1)} ${formatNumber(
                        nutrition.remaining[macro.key],
                        0,
                      )}`}
                  {" left"}
                </strong>
                <span>
                  <i style={{ width: macroProgress(macro.key) }} />
                </span>
              </article>
            ))}
          </div>
        </div>

        <div className="nutrition-time-grid">
          {timelineSlots.map((slot) => (
            <div
              className={`nutrition-drop-slot ${slot % 2 !== 0 ? "half" : ""}`}
              key={`nutrition-slot-${slot}`}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                dropMealLog(slot);
              }}
              style={{
                gridColumn: 3,
                gridRow: slot - timelineStartSlot + 1,
              }}
            />
          ))}
          {hourSlots.map((slot) => (
            (() => {
              const logs = mealLogsForHourSlot(slot);
              const slotTotals = getMealLogTotals(logs);

              return (
                <div
                  className={`nutrition-hour-row ${logs.length > 0 ? "has-entries" : ""}`}
                  key={`nutrition-hour-${slot}`}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    dropMealLog(slot);
                  }}
                  style={{ gridRow: slot - timelineStartSlot + 1 }}
                >
                  <span className="nutrition-hour-label">{timeSlotLabel(slot)}</span>
                  <button
                    className="nutrition-hour-add"
                    onClick={() => openAddAt(slot)}
                    type="button"
                  >
                    <Plus size={22} />
                  </button>
                  {logs.length > 0 && (
                    <div className="nutrition-slot-summary">
                      {macroMeta.map((macro) => (
                        <span className={macro.tone} key={macro.key}>
                          <strong>{formatNumber(slotTotals[macro.key], 0)}</strong>
                          <small>
                            {macro.key === "calories"
                              ? "kcal"
                              : macro.label.slice(0, 1)}
                          </small>
                        </span>
                      ))}
                      <em>{logs.length} Eintrag{logs.length === 1 ? "" : "e"}</em>
                    </div>
                  )}
                  {logs.length > 0 && (
                    <div
                      className={`nutrition-slot-entries ${
                        logs.length > 1 ? "multiple" : ""
                      }`}
                    >
                      {logs.map((mealLog) => {
                        const values = getMealLogMacros(mealLog);
                        const deleteOpen = revealedMealLogId === mealLog.id;
                        const selected = selectedMealLogId === mealLog.id;

                        return (
                          <div className={`nutrition-entry-swipe${deleteOpen ? " delete-open" : ""}`} data-meal-log-id={mealLog.id} key={mealLog.id}>
                            {deleteOpen && (
                              <button
                                aria-label={`${getMealLogTitle(mealLog)} löschen`}
                                className="nutrition-swipe-delete"
                                disabled={deletingMealLogId !== null}
                                onClick={() => void deleteRevealedMealLog(mealLog.id)}
                                type="button"
                              >
                                <Trash2 size={19} />
                              </button>
                            )}
                            <article
                              className={`nutrition-time-entry ${
                                mealLog.quick_add_name
                                  ? "quick"
                                  : mealLog.food_id
                                    ? "food"
                                    : "recipe"
                              } ${editingMealLogId === mealLog.id ? "editing" : ""}${selected ? " selected" : ""}`}
                              draggable
                              onDragEnd={() => setDraggedMealLogId(null)}
                              onDragStart={() => setDraggedMealLogId(mealLog.id)}
                            >
                              <button
                                aria-pressed={selected}
                                className="nutrition-time-entry-main"
                                onClick={() => selectMealLog(mealLog.id)}
                                type="button"
                              >
                                <strong>{selected && <Check className="nutrition-selection-check" aria-hidden="true" size={16} />}{getMealLogTitle(mealLog)}</strong>
                                <span>
                                  {getMealLogTime(mealLog)} · {formatMacroLine(values)}
                                  {mealLog.quick_add_name
                                    ? ""
                                    : ` · ${formatFractionalQuantity(mealLog.quantity)} ${
                                        mealLog.unit
                                      }`}
                                  {mealLog.meal_type ? ` · ${mealLog.meal_type}` : ""}
                                </span>
                                {mealLog.planned_inventory_deduction && (
                                  <span
                                    className={`nutrition-inventory-status ${
                                      mealLog.inventory_deducted_at ? "booked" : "pending"
                                    }`}
                                  >
                                    {mealLog.inventory_deducted_at
                                      ? "Bestand gebucht"
                                      : "Bestand geplant"}
                                  </span>
                                )}
                              </button>
                              {mealLog.planned_inventory_deduction &&
                                !mealLog.inventory_deducted_at && (
                                  <button
                                    className="nutrition-card-edit"
                                    onClick={() =>
                                      void onDeductMealLogInventory(mealLog.id)
                                    }
                                    title="Bestand buchen"
                                    type="button"
                                  >
                                    <Check size={17} />
                                  </button>
                                )}
                              <button
                                className="nutrition-card-edit"
                                onClick={() => onEdit(mealLog)}
                                title="Bearbeiten"
                                type="button"
                              >
                                <Pencil size={17} />
                              </button>
                            </article>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()
          ))}
        </div>

        {selectedMealLog ? (
          <div className="nutrition-selection-actions" role="group" aria-label="Aktionen für den ausgewählten Eintrag">
            <button type="button" className="nutrition-selection-close" aria-label="Auswahl aufheben" onClick={() => setSelectedMealLogId(null)}>
              <X size={20} />
            </button>
            <div className="nutrition-selection-buttons">
              <button type="button" className="button secondary" onClick={() => onEdit(selectedMealLog)}>Ändern</button>
              <button type="button" className="button secondary" onClick={() => setTransferMode("copy")}>Kopieren</button>
              <button type="button" className="button secondary" onClick={() => setTransferMode("move")}>Verschieben</button>
            </div>
          </div>
        ) : <div className="nutrition-search-actions">
          <button
            className="nutrition-search-pill"
            onClick={() => openFoodSearch()}
            type="button"
          >
            <Search size={24} />
            <span>Lebensmittel suchen</span>
          </button>
          {!addSheetOpen && barcodePill}
        </div>}
      </section>

      {selectedMealLog && transferMode && (
        <NutritionTransferDialog
          mealLog={selectedMealLog}
          mode={transferMode}
          onClose={() => setTransferMode(null)}
          onSubmit={async (date, time) => {
            const saved = await onTransfer(selectedMealLog, date, time, transferMode);
            if (saved) {
              setTransferMode(null);
              setSelectedMealLogId(null);
            }
            return saved;
          }}
        />
      )}

      {toolMenuOpen && (
        <ModalBackdrop
          className="nutrition-sheet-backdrop"
          onClose={() => setToolMenuOpen(false)}
        >
          <section className="nutrition-tools-sheet">
            <div className="nutrition-sheet-grip" />
            <div className="nutrition-mealprep-head">
              <div>
                <p className="eyebrow">Kalorientracker</p>
                <h3>Tools</h3>
              </div>
              <button
                className="nutrition-sheet-round"
                onClick={() => setToolMenuOpen(false)}
                title="Schliessen"
                type="button"
              >
                <X size={24} />
              </button>
            </div>
            <div className="nutrition-tools-list">
              <button
                onClick={() => {
                  setToolMenuOpen(false);
                  setActiveTool("mealprep");
                }}
                type="button"
              >
                <Soup size={22} />
                <span>
                  <strong>Mealprep</strong>
                  <small>Woche planen und Bestand buchen</small>
                </span>
              </button>
              <button
                onClick={() => {
                  setToolMenuOpen(false);
                  setActiveTool("weight");
                }}
                type="button"
              >
                <Scale size={22} />
                <span>
                  <strong>Gewicht</strong>
                  <small>Waagenwerte tracken</small>
                </span>
              </button>
            </div>
          </section>
        </ModalBackdrop>
      )}

      {activeTool === "mealprep" && (
        <ModalBackdrop
          className="nutrition-sheet-backdrop nutrition-tool-backdrop"
          onClose={() => setActiveTool(null)}
        >
          <section className="nutrition-mealprep-sheet">
            <div className="nutrition-sheet-grip" />
            <div className="nutrition-mealprep-head">
              <div>
                <p className="eyebrow">Kalorientracker</p>
                <h3>Mealprep</h3>
              </div>
              <button
                className="nutrition-sheet-round"
                onClick={() => setActiveTool(null)}
                title="Schliessen"
                type="button"
              >
                <X size={24} />
              </button>
            </div>
            <MealPrepPlanner
              foods={foods}
              mealLogs={mealLogs}
              onDateChange={onDateChange}
              onDeductMealLogInventory={onDeductMealLogInventory}
              onMealPrepChange={onMealPrepChange}
              productUnits={productUnits}
              recipes={recipes}
              selectedDate={selectedDate}
              userId={userId}
            />
          </section>
        </ModalBackdrop>
      )}

      {activeTool === "weight" && (
        <ModalBackdrop
          className="nutrition-sheet-backdrop nutrition-tool-backdrop"
          onClose={() => setActiveTool(null)}
        >
          <section className="nutrition-weight-sheet">
            <div className="nutrition-sheet-grip" />
            <div className="nutrition-mealprep-head">
              <div>
                <p className="eyebrow">Kalorientracker</p>
                <h3>Gewicht</h3>
              </div>
              <button
                className="nutrition-sheet-round"
                onClick={() => setActiveTool(null)}
                title="Schliessen"
                type="button"
              >
                <X size={24} />
              </button>
            </div>
            <WeightPage
              editingEntryId={editingWeightEntryId}
              entries={weightEntries}
              form={weightForm}
              onCancelEdit={onCancelWeightEdit}
              onDelete={onDeleteWeightEntry}
              onEdit={onEditWeightEntry}
              onFormChange={onWeightFormChange}
              onSubmit={onWeightSubmit}
            />
          </section>
        </ModalBackdrop>
      )}

      {addSheetOpen && (
        <ModalBackdrop
          className="nutrition-sheet-backdrop"
          onClose={closeAddSheet}
        >
          <section className={`nutrition-add-sheet${sheetMode === "scanner" ? " scanner-open" : ""}`} data-search-scroll ref={addSheetRef}>
            <div className="nutrition-sheet-grip" />
            <div className="nutrition-sheet-top">
              <button
                aria-label="Menü schließen"
                className="nutrition-sheet-round"
                onClick={closeAddSheet}
                type="button"
              >
                <X size={24} />
              </button>
              <div className="nutrition-sheet-time">
                <strong>{form.time || "12:00"}</strong>
                <span>{sheetDateTitle}</span>
              </div>
              <div className="nutrition-sheet-mini">
                <strong>
                  {formatNumber(nutrition.totals.calories, 0)} /{" "}
                  {formatNumber(nutrition.goals.calories, 0)}
                </strong>
                <span>
                  {formatNumber(nutrition.totals.protein, 0)} /{" "}
                  {formatNumber(nutrition.goals.protein, 0)} P
                </span>
              </div>
              <div className="nutrition-sheet-actions">
                {sheetMode !== "scanner" && (
                  <button
                    aria-label="Barcode scannen"
                    className="nutrition-sheet-round"
                    disabled={mealSaving}
                    onClick={openBarcodeScanner}
                    title="Barcode scannen"
                    type="button"
                  >
                    <ScanBarcode size={24} />
                  </button>
                )}
                <button
                  aria-label="Menü einklappen"
                  className="nutrition-sheet-round"
                  onClick={closeAddSheet}
                  type="button"
                >
                  <ChevronDown size={24} />
                </button>
              </div>
            </div>

            {sheetMode === "scanner" ? (
              <NutritionBarcodeScanner onBack={() => setSheetMode(scannerReturnMode.current)} onFound={applyBarcodeLookup} />
            ) : sheetMode === "search" ? (
              <>
                <div className="nutrition-search-tabs">
                  <button
                    className={form.kind === "food" ? "active" : ""}
                    onClick={() =>
                      onFormChange({
                        ...form,
                        kind: "food",
                        target_id: "",
                        unit: "g",
                      })
                    }
                    type="button"
                  >
                    <Search size={20} />
                    Search
                  </button>
                  <button
                    className={form.kind === "recipe" ? "active" : ""}
                    onClick={() =>
                      onFormChange({
                        ...form,
                        kind: "recipe",
                        target_id: "",
                        unit: "serving",
                      })
                    }
                    type="button"
                  >
                    <Soup size={20} />
                    Gerichte
                  </button>
                  <button
                    className={form.kind === "quick" ? "active" : ""}
                    onClick={chooseQuickAdd}
                    type="button"
                  >
                    <Gauge size={20} />
                    Quick-Add
                  </button>
                </div>
                {form.kind === "quick" ? (
                  <div className="nutrition-pick-list">
                    <button
                      className="nutrition-pick-item"
                      onClick={chooseQuickAdd}
                      type="button"
                    >
                      <span className="nutrition-pick-icon quick">
                        <Gauge size={24} />
                      </span>
                      <span>
                        <strong>Quick-Add</strong>
                        <small>Freie Naehrwerte</small>
                      </span>
                      <Plus size={20} />
                    </button>
                  </div>
                ) : (
                  <div className="nutrition-search-region" data-search-region>
                    <label className="nutrition-sheet-search">
                      <Search size={22} />
                      <input
                        aria-label={form.kind === "food" ? "Lebensmittel suchen" : "Gericht suchen"}
                        autoComplete="off"
                        autoFocus
                        inputMode="search"
                        onChange={(event) => setNutritionSearch(event.target.value)}
                        placeholder={
                          form.kind === "food"
                            ? "Search for a food"
                            : "Gericht suchen"
                        }
                        value={nutritionSearch}
                      />
                    </label>
                    <div className="nutrition-pick-list" data-search-results="nutrition">
                      {form.kind === "food"
                        ? filteredFoods.map((food) => {
                            const productUnit = productUnitNameForFood(
                              food,
                              productUnits,
                            );
                            const values = getFoodLogMacros(food, 1, productUnit);
                            return (
                              <button
                                className="nutrition-pick-item"
                                key={food.id}
                                onClick={() => chooseFood(food)}
                                type="button"
                              >
                                <span className="nutrition-pick-icon">
                                  <Apple size={24} />
                                </span>
                                <span>
                                  <strong>
                                    {food.name}
                                    {food.brand ? ` By ${food.brand}` : ""}
                                  </strong>
                                  <small>
                                    {formatMacroLine(values)} |{" "}
                                    {formatServingConversion(productUnit, food)}
                                  </small>
                                </span>
                                <Plus size={20} />
                              </button>
                            );
                          })
                        : filteredRecipes.map((recipe) => {
                            const values = getRecipeLogMacros(recipe, 1, "serving");
                            return (
                              <button
                                className="nutrition-pick-item"
                                key={recipe.id}
                                onClick={() => chooseRecipe(recipe)}
                                type="button"
                              >
                                <span className="nutrition-pick-icon">
                                  <Soup size={24} />
                                </span>
                                <span>
                                  <strong>{recipe.name}</strong>
                                  <small>
                                    {formatMacroLine(values)} | 1 serving
                                  </small>
                                </span>
                                <Plus size={20} />
                              </button>
                            );
                          })}
                      {((form.kind === "food" && filteredFoods.length === 0) ||
                        (form.kind === "recipe" && filteredRecipes.length === 0)) && (
                        <EmptyState label="Keine Treffer gefunden" />
                      )}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <form className="nutrition-detail-panel" onSubmit={submitFromSheet}>
                <button
                  className="nutrition-back-button"
                  onClick={() => setSheetMode("search")}
                  type="button"
                >
                  <ChevronLeft size={26} />
                  {selectedTargetName}
                </button>
                {editingMealLogId !== null && (
                  <label className="nutrition-detail-field">
                    <span>Datum</span>
                    <input
                      onChange={(event) => onFormChange({ ...form, date: event.target.value })}
                      required
                      type="date"
                      value={form.date}
                    />
                  </label>
                )}
                <div className="nutrition-detail-macros">
                  {macroMeta.map((macro) => (
                    <article className={macro.tone} key={macro.key}>
                      {macroShareLabel(macro.key, selectedTargetMacros) && (
                        <small>
                          {macroShareLabel(macro.key, selectedTargetMacros)}
                        </small>
                      )}
                      <strong>
                        {formatMacroAmount(selectedTargetMacros[macro.key], macro.key)}
                      </strong>
                      <span>
                        {macro.label}
                        {macro.key !== "calories" ? ` (${macro.unit})` : ""}
                      </span>
                    </article>
                  ))}
                </div>
                {form.kind === "quick" ? (
                  <>
                    <label className="nutrition-detail-field">
                      <span>Name</span>
                      <input
                        onChange={(event) =>
                          onFormChange({ ...form, quick_name: event.target.value })
                        }
                        required
                        value={form.quick_name}
                      />
                    </label>
                    <div className="nutrition-quick-grid">
                      <label className="nutrition-detail-field nutrition-quick-calories">
                        <span>Kalorien</span>
                        <input
                          inputMode="decimal"
                          onChange={(event) =>
                            onFormChange({
                              ...form,
                              quick_calories: event.target.value,
                            })
                          }
                          pattern={fractionNumberPattern}
                          title="Zahl oder Bruch, z.B. 2/3"
                          value={form.quick_calories}
                        />
                        {quickEstimatedCalories > 0 && (
                          <small className="nutrition-estimate">
                            Aus Makros ca. {formatNumber(quickEstimatedCalories, 0)} kcal
                          </small>
                        )}
                      </label>
                      <label className="nutrition-detail-field">
                        <span>Protein</span>
                        <input
                          inputMode="decimal"
                          onChange={(event) =>
                            onFormChange({
                              ...form,
                              quick_protein: event.target.value,
                            })
                          }
                          pattern={fractionNumberPattern}
                          title="Zahl oder Bruch, z.B. 2/3"
                          value={form.quick_protein}
                        />
                      </label>
                      <label className="nutrition-detail-field">
                        <span>Fett</span>
                        <input
                          inputMode="decimal"
                          onChange={(event) =>
                            onFormChange({
                              ...form,
                              quick_fat: event.target.value,
                            })
                          }
                          pattern={fractionNumberPattern}
                          title="Zahl oder Bruch, z.B. 2/3"
                          value={form.quick_fat}
                        />
                      </label>
                      <label className="nutrition-detail-field">
                        <span>Kohlenhydrate</span>
                        <input
                          inputMode="decimal"
                          onChange={(event) =>
                            onFormChange({
                              ...form,
                              quick_carbs: event.target.value,
                            })
                          }
                          pattern={fractionNumberPattern}
                          title="Zahl oder Bruch, z.B. 2/3"
                          value={form.quick_carbs}
                        />
                      </label>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="nutrition-quantity-field">
                      <label className="nutrition-quantity-box">
                        <input
                          aria-describedby={selectedFoodQuantity ? "nutrition-quantity-conversion" : undefined}
                          aria-label="Menge"
                          inputMode="decimal"
                          onChange={(event) =>
                            onFormChange({ ...form, quantity: event.target.value })
                          }
                          pattern={fractionNumberPattern}
                          required
                          title="Zahl oder Bruch, z.B. 2/3"
                          value={form.quantity}
                        />
                        <span>{form.unit}</span>
                      </label>
                      {selectedFoodQuantity && (
                        <output className="nutrition-quantity-conversion" id="nutrition-quantity-conversion">
                          Entspricht {selectedFoodQuantity}
                        </output>
                      )}
                    </div>
                    <div className="nutrition-unit-row">
                      {(form.kind === "food"
                        ? foodUnitOptions(selectedFood, productUnits, form.unit)
                        : [{ value: "serving", label: "serving" }, { value: "recipe", label: "recipe" }]
                      ).map(({ value, label }) => (
                        <button
                          className={form.unit === value ? "active" : ""}
                          key={value}
                          onClick={() => onFormChange({ ...form, unit: value })}
                          type="button"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <label className="nutrition-detail-field">
                  <span>Art</span>
                  <input
                    onChange={(event) =>
                      onFormChange({ ...form, meal_type: event.target.value })
                    }
                    placeholder="Fruehstueck, Mittag, Snack"
                    value={form.meal_type}
                  />
                </label>
                <label className="nutrition-detail-field">
                  <span>Notizen</span>
                  <textarea
                    onChange={(event) =>
                      onFormChange({ ...form, notes: event.target.value })
                    }
                    value={form.notes}
                  />
                </label>
                <div className="nutrition-detail-actions">
                  {editingMealLogId !== null && (
                    <button
                      className="button danger"
                      onClick={() => {
                        onDelete(editingMealLogId);
                        closeAddSheet();
                      }}
                      type="button"
                    >
                      <Trash2 size={16} />
                      <span className="nutrition-action-label-full">Entfernen</span>
                      <span className="nutrition-action-label-short">Entf.</span>
                    </button>
                  )}
                  <button
                    className="button secondary"
                    onClick={closeAddSheet}
                    type="button"
                  >
                    <span className="nutrition-action-label-full">Abbrechen</span>
                    <span className="nutrition-action-label-short">Abbr.</span>
                  </button>
                  {editingMealLogId === null ? (
                    <>
                      <button
                        className="button primary"
                        data-action="add"
                        disabled={mealSaving}
                        type="submit"
                      >
                        <span className="nutrition-action-label-full">
                          Hinzufügen
                        </span>
                        <span className="nutrition-action-label-short">Hinzu</span>
                      </button>
                      <button
                        className="button primary"
                        data-action="add-and-deduct"
                        disabled={mealSaving || !canAddAndDeduct}
                        title={
                          canAddAndDeduct
                            ? `Bucht ${inventoryDeductionSummary} aus dem Bestand ab`
                            : "Nur für Lebensmittel mit ausreichendem Bestand"
                        }
                        type="submit"
                      >
                        <Minus size={16} />
                        <span className="nutrition-action-label-full">
                          Hinzufügen und vom Bestand abziehen
                        </span>
                        <span className="nutrition-action-label-short">Abziehen</span>
                      </button>
                    </>
                  ) : (
                    <button className="button primary" disabled={mealSaving} type="submit">
                      <span className="nutrition-action-label-full">Speichern</span>
                      <span className="nutrition-action-label-short">Sichern</span>
                    </button>
                  )}
                </div>
              </form>
            )}
          </section>
          {sheetMode !== "scanner" && barcodePill}
        </ModalBackdrop>
      )}
    </div>
  );
}

function NutritionTransferDialog({
  mealLog,
  mode,
  onClose,
  onSubmit,
}: {
  mealLog: MealLog;
  mode: MealLogTransferMode;
  onClose: () => void;
  onSubmit: (date: string, time: string) => Promise<boolean>;
}) {
  const [date, setDate] = useState(getMealLogDate(mealLog));
  const [time, setTime] = useState(getMealLogTime(mealLog));
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const action = mode === "copy" ? "Kopieren" : "Verschieben";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !date || !time) return;
    setSaving(true);
    setFailed(false);
    try {
      if (!await onSubmit(date, time)) setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalBackdrop className="nutrition-sheet-backdrop nutrition-tool-backdrop" onClose={() => { if (!saving) onClose(); }}>
      <form className="nutrition-tools-sheet nutrition-transfer-sheet" onSubmit={(event) => void submit(event)}>
        <div className="nutrition-mealprep-head">
          <div>
            <h3>Eintrag {action.toLocaleLowerCase("de-DE")}</h3>
            <p className="eyebrow">{getMealLogTitle(mealLog)}</p>
          </div>
          <button type="button" className="nutrition-sheet-round" aria-label="Schließen" disabled={saving} onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        <div className="nutrition-transfer-fields">
          <label className="nutrition-detail-field">
            <span>Zieldatum</span>
            <input type="date" required disabled={saving} value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
          <label className="nutrition-detail-field">
            <span>Uhrzeit</span>
            <input type="time" required disabled={saving} value={time} onChange={(event) => setTime(event.target.value)} />
          </label>
        </div>
        {failed && <p className="notice error" role="alert">Der Eintrag konnte nicht gespeichert werden. Bitte erneut versuchen.</p>}
        <button type="submit" className="button primary" disabled={saving}>{action}</button>
      </form>
    </ModalBackdrop>
  );
}

function NutritionBarcodeScanner({
  onBack,
  onFound,
}: {
  onBack: () => void;
  onFound: (result: FoodBarcodeLookup) => void;
}) {
  const [manualOpen, setManualOpen] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [barcodeInput, setBarcodeInput] = useState("");
  const [barcodeStatus, setBarcodeStatus] = useState("");
  const [barcodeBusy, setBarcodeBusy] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lookupPending = useRef(false);
  const mounted = useRef(false);
  const onFoundRef = useRef(onFound);

  useEffect(() => {
    onFoundRef.current = onFound;
  }, [onFound]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const lookupBarcode = useCallback(async (code: string) => {
    if (lookupPending.current) return;
    const barcode = code.replace(/\D/g, "");
    setBarcodeInput(barcode);
    if (barcode.length < 8) {
      setBarcodeStatus("Bitte einen gültigen EAN-Code eingeben.");
      return;
    }

    lookupPending.current = true;
    setBarcodeBusy(true);
    setBarcodeStatus("EAN wird gesucht …");
    try {
      const result = await lookupFoodByBarcode(barcode);
      if (mounted.current) onFoundRef.current(result);
    } catch (error) {
      if (mounted.current) {
        setBarcodeStatus(error instanceof Error ? error.message : "EAN konnte nicht gefunden werden.");
      }
    } finally {
      lookupPending.current = false;
      if (mounted.current) setBarcodeBusy(false);
    }
  }, []);

  useEffect(() => {
    if (manualOpen) return;
    const video = videoRef.current;
    if (!video) return;

    let disposed = false;
    let stream: MediaStream | null = null;
    let frame = 0;
    function releaseCamera() {
      disposed = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
      stream = null;
      if (video) video.srcObject = null;
    }

    function showCameraError(message: string) {
      if (disposed) return;
      releaseCamera();
      setCameraActive(false);
      setCameraError(message);
      setManualOpen(true);
    }

    async function startCamera(preview: HTMLVideoElement) {
      const Detector = (globalThis as typeof globalThis & {
        BarcodeDetector?: BarcodeDetectorConstructor;
      }).BarcodeDetector;
      if (!Detector || !navigator.mediaDevices?.getUserMedia) {
        showCameraError("Kamera-Scan ist in diesem Browser nicht verfügbar. Gib den EAN-Code von Hand ein.");
        return;
      }

      try {
        const detector = new Detector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
        const cameraStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (disposed) {
          cameraStream.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = cameraStream;
        preview.srcObject = stream;
        await preview.play();
        if (disposed) return;
        setCameraActive(true);

        async function scanFrame() {
          try {
            const codes = await detector.detect(preview);
            if (disposed) return;
            const barcode = codes[0]?.rawValue;
            if (barcode) {
              releaseCamera();
              setCameraActive(false);
              setManualOpen(true);
              void lookupBarcode(barcode);
              return;
            }
            frame = requestAnimationFrame(() => void scanFrame());
          } catch {
            showCameraError("Barcode-Erkennung fehlgeschlagen. Du kannst die Kamera erneut starten.");
          }
        }

        frame = requestAnimationFrame(() => void scanFrame());
      } catch (error) {
        showCameraError(error instanceof DOMException && error.name === "NotAllowedError"
          ? "Kein Kamerazugriff. Erlaube den Zugriff oder gib den EAN-Code von Hand ein."
          : "Kamera konnte nicht geöffnet werden. Prüfe den Kamerazugriff oder gib den EAN-Code von Hand ein.");
      }
    }

    frame = requestAnimationFrame(() => void startCamera(video));
    return releaseCamera;
  }, [manualOpen, lookupBarcode]);

  function toggleManualEntry() {
    setCameraActive(false);
    setCameraError("");
    setBarcodeStatus("");
    setManualOpen((current) => !current);
  }

  return (
    <div className={`nutrition-scanner-view${manualOpen ? " manual" : ""}`}>
      <header className="nutrition-scanner-header">
        <button aria-label="Zurück" className="nutrition-sheet-round" onClick={onBack} type="button">
          <ChevronLeft size={22} />
        </button>
        <h3>Barcode scannen</h3>
        <button className="button secondary nutrition-scanner-manual" disabled={barcodeBusy}
          aria-expanded={manualOpen} onClick={toggleManualEntry} type="button">
          {manualOpen ? "Kamera" : "EAN eingeben"}
        </button>
      </header>
      {manualOpen ? (
        <form className="nutrition-scanner-form" data-search-region onSubmit={(event) => {
          event.preventDefault();
          void lookupBarcode(barcodeInput);
        }}>
          {cameraError && <p className="nutrition-barcode-message error" role="alert">{cameraError}</p>}
          <label className="nutrition-detail-field">
            <span>EAN-Code</span>
            <input autoComplete="off" disabled={barcodeBusy} inputMode="numeric"
              onChange={(event) => setBarcodeInput(event.target.value)} placeholder="z. B. 400…" value={barcodeInput} />
          </label>
          <button className="button primary" data-search-results disabled={barcodeBusy} type="submit">
            <Search size={16} />
            {barcodeBusy ? "Suche läuft" : "Eintragen"}
          </button>
          {barcodeStatus && (
            <p className={`nutrition-barcode-message${barcodeBusy ? "" : " error"}`} role={barcodeBusy ? "status" : "alert"}>
              {barcodeStatus}
            </p>
          )}
        </form>
      ) : (
        <div className={`nutrition-scanner-preview${cameraActive ? " active" : ""}`}>
          <video aria-hidden="true" autoPlay muted playsInline ref={videoRef} />
          {cameraActive
            ? <div aria-hidden="true" className="nutrition-scanner-reticle" />
            : <p role="status">Kamera wird geöffnet …</p>}
          {cameraActive && <p className="nutrition-scanner-hint">Barcode im Rahmen ausrichten</p>}
        </div>
      )}
    </div>
  );
}

function formatShoppingWeight(
  item: Pick<ShoppingListItem, "quantity" | "unit" | "food" | "inventory_item">,
  productUnits: ProductUnit[],
) {
  const massOptions = { massOnly: true };
  const unitWeight = unitQuantityToGrams(1, item.unit, massOptions);
  if (unitWeight === 1) return null;

  const stock = item.inventory_item;
  const matchingStock = stock && normalizedUnitName(stock.unit) === normalizedUnitName(item.unit) ? stock : null;
  const food = item.food ?? matchingStock;
  const primaryUnit = item.food ? productUnitNameForFood(item.food, productUnits) : item.unit;
  const weight = unitWeight ?? (food ? foodGramsPerUnit(food, primaryUnit, item.unit, massOptions) : null);
  if (weight === null) return null;

  const grams = normalizeFractionalQuantityValue(item.quantity * weight);
  return Number.isFinite(grams) && grams > 0 ? `${formatFractionalQuantity(grams)} g` : null;
}

function ShoppingQuantity({ item, productUnits, showStore = false }: {
  item: ShoppingListItem;
  productUnits: ProductUnit[];
  showStore?: boolean;
}) {
  const weight = formatShoppingWeight(item, productUnits);
  return (
    <span className="shopping-quantity">
      <span>{formatFractionalQuantity(item.quantity)} {item.unit}</span>
      {weight && <span className="shopping-gram-equivalent">· {weight}</span>}
      {showStore && item.store && <span>· {item.store}</span>}
    </span>
  );
}

function ShoppingPage({
  foods,
  form,
  items,
  onImportToInventory,
  onCheck,
  onDelete,
  onIncrease,
  onFormChange,
  onGenerate,
  productUnits,
  onSubmit,
}: {
  foods: Food[];
  form: ShoppingForm;
  items: ShoppingListItem[];
  onImportToInventory: (
    unknownItemAction?: ShoppingListInventoryUnknownAction,
  ) => Promise<ShoppingListInventoryImportResult>;
  onCheck: (item: ShoppingListItem) => void;
  onDelete: (id: number) => void;
  onIncrease: (item: ShoppingListItem) => void;
  onFormChange: (value: ShoppingForm) => void;
  onGenerate: () => void;
  productUnits: ProductUnit[];
  onSubmit: (event: FormEvent) => void;
}) {
  const [inventoryImportBusy, setInventoryImportBusy] = useState(false);
  const [inventoryImportResult, setInventoryImportResult] =
    useState<ShoppingListInventoryImportResult | null>(null);
  const [foodSearchQuery, setFoodSearchQuery] = useState("");
  const selectedFood =
    foods.find((food) => String(food.id) === form.food_id) ?? null;
  const selectedFoodUnit = selectedFood
    ? productUnitNameForFood(selectedFood, productUnits)
    : "";
  const formWeight = formatShoppingWeight({
    food: selectedFood,
    quantity: toQuantityNumber(form.quantity),
    unit: form.source === "food" ? selectedFoodUnit : form.unit,
  }, productUnits);
  const checkedCount = items.filter((item) => item.is_checked).length;

  async function importToInventory(
    unknownItemAction: ShoppingListInventoryUnknownAction = "ask",
  ) {
    try {
      setInventoryImportBusy(true);
      const result = await onImportToInventory(unknownItemAction);
      setInventoryImportResult(result);
    } finally {
      setInventoryImportBusy(false);
    }
  }

  function selectFood(food: Food) {
    const unit = productUnitNameForFood(food, productUnits);
    setFoodSearchQuery("");
    onFormChange({
      ...form,
      food_id: String(food.id),
      quantity: form.quantity || "1",
      unit: unit || "pcs",
    });
  }

  function updateFoodSearch(query: string) {
    setFoodSearchQuery(query);
    if (form.food_id !== "") {
      onFormChange({
        ...form,
        food_id: "",
        unit: "",
      });
    }
  }

  function selectSource(source: ShoppingForm["source"]) {
    setFoodSearchQuery("");
    onFormChange({
      ...initialShoppingForm,
      source,
      notes: form.notes,
      quantity: form.quantity || "1",
      unit: source === "text" ? "pcs" : form.unit,
    });
  }

  const canSubmit =
    form.source === "food" ? form.food_id !== "" : form.name.trim() !== "";

  return (
    <div className="work-layout">
      <section className="section wide">
        <div className="section-header">
          <div>
            <p className="eyebrow">{items.length - checkedCount} offen · {checkedCount} abgehakt</p>
            <h2>Einkaufsliste</h2>
          </div>
          <div className="shopping-header-actions">
            <button
              className="button primary"
              disabled={checkedCount === 0 || inventoryImportBusy}
              onClick={() => void importToInventory()}
              title="Nur abgehakte Artikel werden in den Bestand übernommen"
              type="button"
            >
              <Database size={16} />
              {inventoryImportBusy ? "Wird übernommen" : "In Bestand übernehmen"}
            </button>
            <button className="button secondary" onClick={onGenerate} title="Nur Fehlmengen bis zum Mindestbestand ergänzen; offene Einkaufspositionen werden angerechnet" type="button">
              <RefreshCw size={16} />
              Aus Lagerbestand
            </button>
          </div>
        </div>
        {inventoryImportResult && (
          <div
            className={`shopping-import-message ${
              inventoryImportResult.requires_decision ? "needs-decision" : "done"
            }`}
          >
            <div>
              <strong>{inventoryImportResult.message}</strong>
              {inventoryImportResult.requires_decision ? (
                <span>
                  {inventoryImportResult.unknown_items
                    .map((item) => `${item.name} (${formatFractionalQuantity(item.quantity)} ${item.unit})`)
                    .join(", ")}
                </span>
              ) : (
                <span>
                  {inventoryImportResult.imported_count} uebernommen,{" "}
                  {inventoryImportResult.deleted_shopping_item_ids.length} von der Liste entfernt
                </span>
              )}
            </div>
            {inventoryImportResult.requires_decision && (
              <div className="shopping-import-actions">
                <button
                  className="button primary"
                  disabled={inventoryImportBusy}
                  onClick={() => void importToInventory("create")}
                  type="button"
                >
                  Ins System uebernehmen
                </button>
                <button
                  className="button danger"
                  disabled={inventoryImportBusy}
                  onClick={() => void importToInventory("delete")}
                  type="button"
                >
                  Von Liste loeschen
                </button>
                <button
                  className="button secondary"
                  disabled={inventoryImportBusy}
                  onClick={() => void importToInventory("keep")}
                  type="button"
                >
                  Stehen lassen
                </button>
              </div>
            )}
          </div>
        )}
        <div className="shopping-list">
          {items.length === 0 ? (
            <EmptyState label="Keine Artikel vorhanden" />
          ) : (
            items.map((item) => (
              <article
                className={`shopping-item ${item.is_checked ? "checked" : ""}`}
                key={item.id}
              >
                <button
                  className="check-button"
                  onClick={() => onCheck(item)}
                  title={item.is_checked ? "Zuruecksetzen" : "Abhaken"}
                  type="button"
                >
                  {item.is_checked ? <X size={16} /> : <Check size={16} />}
                </button>
                <div>
                  <strong>{item.name}</strong>
                  <ShoppingQuantity item={item} productUnits={productUnits} showStore />
                </div>
                <button
                  className="icon-button"
                  onClick={() => onIncrease(item)}
                  title="Menge erhoehen"
                  type="button"
                >
                  <Plus size={16} />
                </button>
                <button
                  className="icon-button danger"
                  onClick={() => onDelete(item.id)}
                  title="Loeschen"
                  type="button"
                >
                  <Trash2 size={16} />
                </button>
              </article>
            ))
          )}
        </div>
      </section>

      <Panel title="Einkaufsartikel hinzufügen">
        <form className="form-grid shopping-add-form" onSubmit={onSubmit}>
          <div className="shopping-source-tabs" role="tablist" aria-label="Quelle">
            {[
              { id: "food", label: "Lebensmittel" },
              { id: "text", label: "Freitext" },
            ].map((source) => (
              <button
                className={form.source === source.id ? "active" : ""}
                key={source.id}
                onClick={() => selectSource(source.id as ShoppingForm["source"])}
                aria-selected={form.source === source.id}
                role="tab"
                type="button"
              >
                {source.label}
              </button>
            ))}
          </div>

          {form.source === "food" && (
            <>
              <FoodSearchField
                foods={foods}
                onChange={updateFoodSearch}
                onSelect={selectFood}
                selectedFoodId={form.food_id}
                value={selectedFood ? formatFoodSuggestionLabel(selectedFood) : foodSearchQuery}
              />
              {selectedFood && (
                <div className="shopping-inventory-summary">
                  <span>Umrechnung</span>
                  <strong>
                    {formatServingConversion(
                      selectedFoodUnit,
                      selectedFood,
                    )}
                  </strong>
                </div>
              )}
              {selectedFoodUnit && (
                <div className="shopping-inventory-summary">
                  <span>Einheit</span>
                  <strong>{selectedFoodUnit}</strong>
                </div>
              )}
            </>
          )}

          {form.source === "text" && (
            <TextInput
              label="Artikelname"
              onChange={(name) => onFormChange({ ...form, name })}
              required
              value={form.name}
            />
          )}
          <FractionNumberInput
            label="Einkaufsmenge"
            onChange={(quantity) => onFormChange({ ...form, quantity })}
            value={form.quantity}
          />
          {formWeight && (
            <div className="shopping-inventory-summary">
              <span>Gesamtgewicht</span>
              <strong>{formWeight}</strong>
            </div>
          )}
          {form.source === "text" && (
            <TextInput
              label="Einheit"
              onChange={(unit) => onFormChange({ ...form, unit })}
              required
              value={form.unit}
            />
          )}
          <TextInput
            label="Notiz"
            onChange={(notes) => onFormChange({ ...form, notes })}
            value={form.notes}
          />
          <button
            className="button primary full shopping-add-submit"
            disabled={!canSubmit}
            type="submit"
          >
            <Plus size={16} />
            Zur Einkaufsliste
          </button>
        </form>
      </Panel>
    </div>
  );
}

function SettingsPage({
  session,
  activeUser,
  apiBaseUrl,
  csvImportForm,
  csvImportResult,
  csvImportRunning,
  databaseImportFile,
  databaseTransferMessage,
  databaseTransferResult,
  databaseTransferRunning,
  editingUserId,
  form,
  grocyUploadFiles,
  onCancelEditing,
  onCsvImportFormChange,
  onCsvImportSubmit,
  onDatabaseBusyChange,
  onDatabaseExport,
  onDatabaseImportFileChange,
  onDatabaseImportSubmit,
  onDelete,
  onEdit,
  onFormChange,
  onGrocyUploadFilesChange,
  onGrocyUploadSubmit,
  onSettingsFormChange,
  onSettingsSubmit,
  onSubmit,
  settingsForm,
  userId,
  users,
  onUserIdChange,
}: {
  session: SessionInfo;
  activeUser: User | null;
  apiBaseUrl: string;
  csvImportForm: CsvImportForm;
  csvImportResult: CsvImportResult | null;
  csvImportRunning: boolean;
  databaseImportFile: File | null;
  databaseTransferMessage: string;
  databaseTransferResult: DatabaseImportResult | null;
  databaseTransferRunning: boolean;
  editingUserId: number | null;
  form: UserForm;
  grocyUploadFiles: File[];
  onCancelEditing: () => void;
  onCsvImportFormChange: (value: CsvImportForm) => void;
  onCsvImportSubmit: (event: FormEvent) => void;
  onDatabaseBusyChange: (busy: boolean) => void;
  onDatabaseExport: () => void;
  onDatabaseImportFileChange: (value: File | null) => void;
  onDatabaseImportSubmit: (event: FormEvent, options: DatabaseImportOptions) => void;
  onDelete: (user: User) => void;
  onEdit: (user: User) => void;
  onFormChange: (value: UserForm) => void;
  onGrocyUploadFilesChange: (value: File[]) => void;
  onGrocyUploadSubmit: (event: FormEvent) => void;
  onSettingsFormChange: (value: UserSettingsForm) => void;
  onSettingsSubmit: (event: FormEvent) => void;
  onSubmit: (event: FormEvent) => void;
  settingsForm: UserSettingsForm;
  userId: number;
  users: User[];
  onUserIdChange: (value: number) => void;
}) {
  const goals = macroGoalsFromPercentages(settingsForm);
  const percentTotal = macroPercentTotal(settingsForm);
  const isMacroBalanceValid = Math.abs(percentTotal - 100) <= 0.01;
  const importedTables = databaseTransferResult?.imported_tables ?? {};
  const importedTableCount = Object.keys(importedTables).length;
  const importedRowCount = Object.values(importedTables).reduce(
    (sum, value) => sum + value,
    0,
  );
  const importedTrainingRows = databaseTransferResult?.training_rows ?? 0;

  return (
    <div className="settings-layout">
      <section className="section settings-panel">
        <div className="settings-row">
          <span>Version</span>
          <strong>{appVersion}</strong>
        </div>
        {session.ha_user_id && <div className="settings-row"><span>Deine HA-Benutzer-ID</span><code style={{ overflowWrap: "anywhere" }}>{session.ha_user_id}</code></div>}
        <div className="settings-row">
          <span>Update-Quelle</span>
          <strong>{updateSourceLabel}</strong>
        </div>
        <div className="settings-row">
          <span>API</span>
          <strong>{apiBaseUrl}</strong>
        </div>
        <div className="settings-row">
          <span>Aktiver User</span>
          <select
            onChange={(event) => onUserIdChange(toNumber(event.target.value, 1))}
            value={userId}
          >
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.username}
              </option>
            ))}
          </select>
        </div>
        <div className="user-list">
          {users.map((user) => (
            <article className="user-row" key={user.id}>
              <div className="user-avatar">
                <strong>{user.username.slice(0, 1)}</strong>
              </div>
              <div>
                <strong>{user.username}</strong>
                <span>@{user.username}</span>
              </div>
              {session.is_admin && <div className="user-actions">
                <button
                  className="icon-button"
                  onClick={() => onEdit(user)}
                  title="User bearbeiten"
                  type="button"
                >
                  <Pencil size={16} />
                </button>
                <button
                  className="icon-button danger"
                  disabled={users.length <= 1}
                  onClick={() => onDelete(user)}
                  title={
                    users.length <= 1
                      ? "Mindestens ein User bleibt erhalten"
                      : "User loeschen"
                  }
                  type="button"
                >
                  <Trash2 size={16} />
                </button>
              </div>}
            </article>
          ))}
        </div>
      </section>

      <div className="settings-side">
        <Panel title="Theme und Ziele">
          <form className="settings-preferences-form" onSubmit={onSettingsSubmit}>
            <div className="active-user-chip">
              <span>Aktiver User</span>
              <strong>{activeUser?.username ?? "-"}</strong>
            </div>

            <div className="theme-option-grid">
              {themeOptions.map((theme) => (
                <button
                  className={`theme-option ${
                    settingsForm.theme === theme.id ? "active" : ""
                  }`}
                  key={theme.id}
                  onClick={() =>
                    onSettingsFormChange({ ...settingsForm, theme: theme.id })
                  }
                  type="button"
                >
                  <span className="theme-swatches" aria-hidden="true">
                    {theme.swatches.map((color) => (
                      <i key={color} style={{ background: color }} />
                    ))}
                  </span>
                  <span>
                    <strong>{theme.label}</strong>
                  </span>
                </button>
              ))}
            </div>

            <NumberInput
              label="Kalorienziel"
              min="1"
              onChange={(daily_calories) =>
                onSettingsFormChange({ ...settingsForm, daily_calories })
              }
              required
              step="1"
              value={settingsForm.daily_calories}
            />

            <div className="macro-settings-grid">
              <NumberInput
                label="Protein %"
                min="0"
                onChange={(protein_percent) =>
                  onSettingsFormChange({ ...settingsForm, protein_percent })
                }
                required
                step="0.1"
                value={settingsForm.protein_percent}
              />
              <NumberInput
                label="Fett %"
                min="0"
                onChange={(fat_percent) =>
                  onSettingsFormChange({ ...settingsForm, fat_percent })
                }
                required
                step="0.1"
                value={settingsForm.fat_percent}
              />
              <NumberInput
                label="Kohlenhydrate %"
                min="0"
                onChange={(carbs_percent) =>
                  onSettingsFormChange({ ...settingsForm, carbs_percent })
                }
                required
                step="0.1"
                value={settingsForm.carbs_percent}
              />
            </div>

            <div
              className={`macro-balance ${
                isMacroBalanceValid ? "balanced" : "unbalanced"
              }`}
            >
              <span>Summe</span>
              <strong>{formatNumber(percentTotal, 1)}%</strong>
            </div>

            <div className="calculated-macro-grid">
              {macroMeta.map((macro) => (
                <article className={macro.tone} key={macro.key}>
                  <span>{macro.label}</span>
                  <strong>
                    {formatMacroAmount(goals[macro.key], macro.key)}
                  </strong>
                  <small>{macro.unit}</small>
                </article>
              ))}
            </div>

            <button
              className="button primary full"
              disabled={!activeUser || !isMacroBalanceValid}
              type="submit"
            >
              <CheckCircle2 size={16} />
              Einstellungen speichern
            </button>
          </form>
        </Panel>

        {session.is_admin && <>
        <Panel title={editingUserId === null ? "User anlegen" : "User bearbeiten"}>
          <form className="form-grid" onSubmit={onSubmit}>
            <TextInput
              label="Username"
              onChange={(username) => onFormChange({ ...form, username })}
              required
              value={form.username}
            />
            <TextInput
              label="HA-Benutzer-ID (optional)"
              onChange={(home_assistant_user_id) => onFormChange({ ...form, home_assistant_user_id })}
              value={form.home_assistant_user_id}
            />
            <div className="form-actions">
              <button className="button primary" type="submit">
                {editingUserId === null ? <Plus size={16} /> : <Pencil size={16} />}
                {editingUserId === null ? "Anlegen" : "Speichern"}
              </button>
              {editingUserId !== null && (
                <button
                  className="button secondary"
                  onClick={onCancelEditing}
                  type="button"
                >
                  <X size={16} />
                  Abbrechen
                </button>
              )}
            </div>
          </form>
        </Panel>

        <Panel title="Datenbank löschen">
          <DatabaseReset busy={databaseTransferRunning} onBusyChange={onDatabaseBusyChange} />
        </Panel>

        <Panel title="Import und Export">
          <div className="settings-import-form" id="database-transfer">
            <button
              className="button secondary full"
              disabled={databaseTransferRunning}
              onClick={onDatabaseExport}
              type="button"
            >
              <Download size={16} />
              Datenbank herunterladen
            </button>

            <DatabaseImportForm
              file={databaseImportFile}
              busy={databaseTransferRunning}
              onFileChange={onDatabaseImportFileChange}
              onSubmit={onDatabaseImportSubmit}
            />

            {(databaseTransferMessage || databaseTransferResult) && (
              <div className="database-transfer-result">
                {databaseTransferMessage && <strong>{databaseTransferMessage}</strong>}
                {databaseTransferResult?.backup_path && (
                  <span>Backup: {databaseTransferResult.backup_path}</span>
                )}
                {databaseTransferResult && (
                  <>
                    <span>
                      Importiert: {importedTableCount} Tabellen, {importedRowCount} Datensaetze
                    </span>
                    <span>Training: {importedTrainingRows} Datensaetze</span>
                    {(databaseTransferResult.warnings ?? []).map((warning) => (
                      <span className="database-transfer-warning" key={warning}>
                        {warning}
                      </span>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        </Panel>

        <Panel title="Grocy CSV-Import">
          <form className="settings-import-form" onSubmit={onGrocyUploadSubmit}>
            <label className="file-field">
              <span>CSV oder ZIP vom PC</span>
              <input
                accept=".csv,.zip,text/csv,application/zip"
                multiple
                onChange={(event) =>
                  onGrocyUploadFilesChange(Array.from(event.target.files ?? []))
                }
                type="file"
              />
              <strong>
                {grocyUploadFiles.length > 0
                  ? `${grocyUploadFiles.length} Datei(en) ausgewaehlt`
                  : "Keine Datei ausgewaehlt"}
              </strong>
            </label>
            <button
              className="button primary full"
              disabled={csvImportRunning || grocyUploadFiles.length === 0}
              type="submit"
            >
              <Upload size={16} />
              {csvImportRunning ? "Upload laeuft" : "CSV/ZIP hochladen"}
            </button>
          </form>

          <form className="settings-import-form" onSubmit={onCsvImportSubmit}>
            <label className="check-field">
              <input
                checked={csvImportForm.dryRun}
                onChange={(event) =>
                  onCsvImportFormChange({
                    ...csvImportForm,
                    dryRun: event.target.checked,
                  })
                }
                type="checkbox"
              />
              <span>Testlauf</span>
            </label>
            <button
              className="button primary full"
              disabled={csvImportRunning}
              type="submit"
            >
              <Database size={16} />
              {csvImportRunning ? "Import laeuft" : "Aus Serverordner importieren"}
            </button>
          </form>

          {csvImportResult && (
            <div className="csv-import-result">
              <div className="csv-import-meta">
                <span>{csvImportResult.dry_run ? "Testlauf" : "Import"}</span>
                <strong>{csvImportResult.directory}</strong>
              </div>
              <div className="csv-import-grid">
                {Object.entries(csvImportResult.imported).map(([key, value]) => (
                  <article key={key}>
                    <strong>{key.replace(/_/g, " ")}</strong>
                    <span>
                      +{value.created ?? 0} / {value.updated ?? 0} /{" "}
                      {value.skipped ?? 0}
                    </span>
                  </article>
                ))}
              </div>
              {csvImportResult.warnings.length > 0 && (
                <div className="csv-import-warnings">
                  {csvImportResult.warnings.slice(0, 4).map((warning) => (
                    <span key={warning}>{warning}</span>
                  ))}
                </div>
              )}
            </div>
          )}
        </Panel>
        </>}
      </div>
    </div>
  );
}

function Panel({
  actions,
  children,
  className = "",
  title,
}: {
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  title: string;
}) {
  return (
    <section className={["panel", className].filter(Boolean).join(" ")}>
      <div className="panel-header">
        <h2>{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

function useCloseOnOutsideClick<TElement extends HTMLElement>(
  active: boolean,
  onClose: () => void,
) {
  const containerRef = useRef<TElement | null>(null);

  useEffect(() => {
    if (!active) {
      return;
    }

    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }
      if (!containerRef.current?.contains(target)) {
        onClose();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [active, onClose]);

  return containerRef;
}

function ModalBackdrop({
  children,
  className = "modal-backdrop",
  onClose,
  role = "dialog",
}: {
  children: React.ReactNode;
  className?: string;
  onClose: () => void;
  role?: "dialog" | "presentation";
}) {
  function handleBackdropClick(event: ReactMouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) {
      onClose();
    }
  }

  return (
    <div
      aria-modal={role === "dialog" ? true : undefined}
      className={className}
      onClick={handleBackdropClick}
      role={role}
    >
      {children}
    </div>
  );
}

function TextInput({
  inputMode,
  label,
  max,
  maxLength,
  min,
  onChange,
  pattern,
  required,
  step,
  title,
  type = "text",
  value,
}: {
  inputMode?:
    | "decimal"
    | "email"
    | "none"
    | "numeric"
    | "search"
    | "tel"
      | "text"
      | "url";
  label: string;
  max?: string;
  maxLength?: number;
  min?: string;
  onChange: (value: string) => void;
  pattern?: string;
  required?: boolean;
  step?: string;
  title?: string;
  type?: string;
  value: string;
}) {
  return (
    <label>
      <span>{label}</span>
      <input
        inputMode={inputMode}
        max={max}
        maxLength={maxLength}
        min={min}
        onChange={(event) => onChange(event.target.value)}
        pattern={pattern}
        required={required}
        step={step}
        title={title}
        type={type}
        value={value}
      />
    </label>
  );
}

function ProductUnitFields({ allowExistingConversion = false, form, onChange, productUnits }: {
  allowExistingConversion?: boolean;
  form: ProductUnitForm;
  onChange: (value: ProductUnitForm) => void;
  productUnits: ProductUnit[];
}) {
  const conversionUnitOptions = unitOptionsWithCurrent(
    configuredConversionUnitNames(productUnits),
    form.default_conversion_unit,
    allowExistingConversion,
  );
  return (
    <>
      <TextInput
        label="Name"
        maxLength={32}
        onChange={(name) => onChange({ ...form, name })}
        required
        value={form.name}
      />
      <fieldset className="unit-conversion-fields">
        <legend>Standardumrechnung (optional)</legend>
        <div className="inline-field-pair">
          <NumberInput
            label={`1 ${form.name.trim() || "Einheit"} =`}
            min="0"
            onChange={(default_conversion_quantity) => onChange({ ...form, default_conversion_quantity })}
            required={Boolean(form.default_conversion_unit)}
            step="any"
            value={form.default_conversion_quantity}
          />
          <label>
            <span>Umrechnungseinheit</span>
            <select
              onChange={(event) => onChange({ ...form, default_conversion_unit: event.target.value })}
              required={Boolean(form.default_conversion_quantity)}
              value={form.default_conversion_unit}
            >
              <option value="">Keine</option>
              {conversionUnitOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
        <small>Vorschlag für neue Produkte und beim Wechsel der Mengeneinheit.</small>
      </fieldset>
    </>
  );
}

function NumberInput({
  label,
  max,
  min,
  onChange,
  required,
  step,
  value,
}: {
  label: string;
  max?: string;
  min?: string;
  onChange: (value: string) => void;
  required?: boolean;
  step?: string;
  value: string;
}) {
  return (
    <TextInput
      label={label}
      max={max}
      min={min}
      onChange={onChange}
      required={required}
      step={step}
      type="number"
      value={value}
    />
  );
}

function DecimalNumberInput({
  label,
  min,
  onChange,
  required,
  step = 0.1,
  value,
}: {
  label: string;
  min?: number;
  onChange: (value: number) => void;
  required?: boolean;
  step?: number;
  value: number;
}) {
  const [draft, setDraft] = useState(value === 0 ? "" : String(value));

  useEffect(() => {
    setDraft(value === 0 ? "" : String(value));
  }, [value]);

  return (
    <label>
      <span>{label}</span>
      <input
        inputMode="decimal"
        min={min}
        onChange={(event) => {
          const nextDraft = event.target.value;
          setDraft(nextDraft);
          if (nextDraft.trim() === "") {
            onChange(0);
            return;
          }
          const nextValue = Number(nextDraft);
          if (Number.isFinite(nextValue)) {
            onChange(nextValue);
          }
        }}
        required={required}
        step={step}
        type="number"
        value={draft}
      />
    </label>
  );
}

const fractionNumberFormat =
  "\\d+(?:[,.]\\d+)?" +
  "(?:\\s+\\d+(?:[,.]\\d+)?\\s*/\\s*\\d+(?:[,.]\\d+)?|" +
  "\\s*/\\s*\\d+(?:[,.]\\d+)?)?";
const fractionNumberPattern = `\\s*${fractionNumberFormat}\\s*`;

function FractionNumberInput({
  allowNegative = false,
  label,
  onChange,
  required,
  value,
}: {
  allowNegative?: boolean;
  label: string;
  onChange: (value: string) => void;
  required?: boolean;
  value: string;
}) {
  return (
    <TextInput
      inputMode="decimal"
      label={label}
      onChange={onChange}
      pattern={allowNegative ? `\\s*-?${fractionNumberFormat}\\s*` : fractionNumberPattern}
      required={required}
      title="Zahl oder Bruch, z.B. 2/3"
      value={value}
    />
  );
}

function DateInput({
  label,
  onChange,
  required,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  required?: boolean;
  value: string;
}) {
  return (
    <TextInput
      label={label}
      onChange={onChange}
      required={required}
      type="date"
      value={value}
    />
  );
}

function EmptyState({ label }: { label: string }) {
  return <div className="empty-state">{label}</div>;
}

function StatusBadge({
  label,
  status,
}: {
  label: string;
  status: InventoryStatus;
}) {
  return <span className={`status-badge ${status}`}>{label}</span>;
}

function WarningCount({
  label,
  onClick,
  tone,
  value,
}: {
  label: string;
  onClick?: () => void;
  tone: InventoryStatus;
  value: number;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      className={`warning-count ${tone} ${onClick ? "dashboard-warning-link" : ""}`}
      onClick={onClick}
      type={onClick ? "button" : undefined}
    >
      <strong>{value}</strong>
      <span>{label}</span>
    </Tag>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="stat">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
