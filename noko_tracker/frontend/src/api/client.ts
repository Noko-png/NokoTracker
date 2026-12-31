import { loadAllPages } from "../pagination";
import { resolveApiBaseUrl } from "./baseUrl";
import { readJsonResponse } from "./response";

export const API_BASE_URL = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL);

function apiUrl(path: string) {
  const normalizedPath = path.replace(/^\/+/, "");
  const normalizedBase = API_BASE_URL.replace(/\/+$/, "");

  if (!normalizedBase || normalizedBase === ".") {
    return normalizedPath;
  }

  return `${normalizedBase}/${normalizedPath}`;
}

export type DashboardSummary = {
  users: number;
  foods: number;
  recipes: number;
  inventory_items: number;
  shopping_open_items: number;
  upcoming_events: number;
  recent_meals: number;
};

export type ThemeName = "light" | "dark" | "purple" | "google";

export type User = {
  id: number;
  username: string;
  home_assistant_user_id?: string | null;
  theme: ThemeName;
  daily_calories: number;
  protein_percent: number;
  fat_percent: number;
  carbs_percent: number;
  target_weight_kg?: number | null;
  target_weight_date?: string | null;
};

export type UserCreate = Omit<User, "id">;
export type UserUpdate = Partial<UserCreate>;

export type SessionInfo = {
  user_id: number | null;
  is_admin: boolean;
  ha_user_id: string | null;
  ha_username: string | null;
  admin_configured: boolean;
};

export function getSession() {
  return request<SessionInfo>("/session");
}

export type HealthSensorSelection = {
  steps_entity?: string;
  pulse_entity?: string;
  sleep_entity?: string;
};

export type HealthTestSensor = {
  entity_id: string;
  name: string;
  kind: "steps" | "heart_rate" | "resting_heart_rate" | "sleep";
  value: number | null;
  unit: string | null;
  state: "available" | "unknown" | "unavailable" | "invalid" | "missing";
  last_updated: string | null;
  selection: "automatic" | "manual";
};

export type HealthTestResult = {
  status: "connected" | "empty" | "not_configured";
  message: string;
  checked_at: string;
  sensors: HealthTestSensor[];
};

export function getHealthTest(selection: HealthSensorSelection = {}, signal?: AbortSignal) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(selection)) {
    if (value?.trim()) params.set(key, value.trim());
  }
  const query = params.toString();
  return request<HealthTestResult>(`/health-connect/test${query ? `?${query}` : ""}`, {
    signal, cache: "no-store",
  });
}

export type Food = {
  id: number;
  name: string;
  emoji: string;
  is_archived: boolean;
  brand?: string | null;
  category?: string | null;
  storage_location?: string | null;
  product_group_id?: number | null;
  product_unit_id?: number | null;
  minimum_quantity: number;
  barcode?: string | null;
  barcodes?: string[];
  purchase_date?: string | null;
  expiry_days?: number | null;
  price?: number | null;
  serving_size: number;
  serving_unit: string;
  conversions: FoodConversion[];
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  created_at: string;
  updated_at: string;
  fiber_per_100g: number;
  sugar_per_100g: number;
  caffeine_mg_per_100g?: number | null;
};

export type FoodConversion = {
  id: number;
  food_id: number;
  quantity: number;
  unit: string;
  target_unit?: string | null;
  created_at: string;
  updated_at: string;
};

export type FoodConversionCreate = {
  quantity: number;
  unit: string;
  target_unit?: string | null;
};

export type FoodCreatePayload = Omit<
  Partial<Food>,
  "id" | "conversions" | "created_at" | "updated_at"
> & {
  conversions?: FoodConversionCreate[];
};

export type ProductGroup = {
  id: number;
  name: string;
  priority: number;
  default_expiry_days?: number | null;
  default_storage_location?: string | null;
  created_at: string;
  updated_at: string;
};

export type ProductGroupCreate = Omit<
  ProductGroup,
  "id" | "created_at" | "updated_at"
>;

export type ProductGroupUpdate = Partial<ProductGroupCreate>;

export type ProductUnit = {
  id: number;
  name: string;
  default_conversion_quantity?: number | null;
  default_conversion_unit?: string | null;
  created_at: string;
  updated_at: string;
};

export type ProductUnitCreate = Omit<
  ProductUnit,
  "id" | "created_at" | "updated_at"
>;

export type ProductUnitUpdate = Partial<ProductUnitCreate>;

export type StorageLocation = {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
};

export type StorageLocationCreate = Omit<
  StorageLocation,
  "id" | "created_at" | "updated_at"
>;

export type StorageLocationUpdate = Partial<StorageLocationCreate>;

export type InventoryItem = {
  id: number;
  food_id?: number | null;
  name: string;
  emoji: string;
  brand?: string | null;
  category?: string | null;
  quantity: number;
  unit: string;
  minimum_quantity: number;
  storage_location?: string | null;
  expiry_days?: number | null;
  expiry_date?: string | null;
  purchase_date?: string | null;
  price?: number | null;
  barcode?: string | null;
  image_path?: string | null;
  notes?: string | null;
  product_group_id?: number | null;
  product_group?: ProductGroup | null;
  product_unit_id?: number | null;
  product_unit?: ProductUnit | null;
  food?: Food | null;
  serving_size: number;
  serving_unit: string;
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  created_at: string;
  updated_at: string;
};

export type InventoryItemSummary = Pick<
  InventoryItem,
  | "id"
  | "name"
  | "emoji"
  | "brand"
  | "food_id"
  | "quantity"
  | "unit"
  | "minimum_quantity"
  | "storage_location"
  | "expiry_days"
  | "expiry_date"
  | "product_group_id"
  | "product_unit_id"
  | "calories_per_100g"
  | "protein_per_100g"
  | "carbs_per_100g"
  | "fat_per_100g"
> & Partial<Pick<InventoryItem, "serving_size" | "serving_unit">>;

export type FoodBarcodeLookup = {
  barcode: string;
  source: "local_food" | "local_inventory" | "open_food_facts";
  food: Food;
  inventory_items: InventoryItemSummary[];
};

export type FoodBarcodePreview = {
  barcode: string;
  source: "local_food" | "local_inventory" | "open_food_facts";
  name: string;
  brand?: string | null;
  category?: string | null;
  serving_size: number;
  serving_unit: string;
  calories_per_100g: number;
  protein_per_100g: number;
  fat_per_100g: number;
  carbs_per_100g: number;
  fiber_per_100g: number;
  sugar_per_100g: number;
  caffeine_mg_per_100g?: number | null;
};

export type RecipeIngredient = {
  id: number;
  recipe_id: number;
  food_id: number;
  quantity: number;
  unit: string;
  notes?: string | null;
  food: Pick<
    Food,
    | "id"
    | "name"
    | "emoji"
    | "brand"
    | "category"
    | "product_unit_id"
    | "serving_size"
    | "serving_unit"
    | "conversions"
    | "calories_per_100g"
    | "protein_per_100g"
    | "carbs_per_100g"
    | "fat_per_100g"
  >;
};

export type RecipeIngredientCreate = {
  food_id: number;
  quantity: number;
  unit: string;
  notes?: string | null;
};

export type RecipeIngredientUpdate = Partial<RecipeIngredientCreate>;

export type Recipe = {
  id: number;
  name: string;
  emoji: string;
  is_archived: boolean;
  description?: string | null;
  instructions?: string | null;
  tags: string[];
  spices?: string[];
  image_path?: string | null;
  servings: number;
  prep_time_minutes?: number | null;
  cook_time_minutes?: number | null;
  created_by_user_id?: number | null;
  prepared_food_id?: number | null;
  prepared_food?: Food | null;
  ingredients: RecipeIngredient[];
  created_at: string;
  updated_at: string;
};

export type RecipeCreate = {
  name: string;
  emoji?: string;
  description?: string | null;
  instructions?: string | null;
  tags?: string[];
  spices?: string[];
  image_path?: string | null;
  servings: number;
  prep_time_minutes?: number | null;
  cook_time_minutes?: number | null;
  created_by_user_id?: number | null;
  ingredients?: RecipeIngredientCreate[];
};

export type RecipeUpdate = Partial<RecipeCreate>;

export type MacroValues = {
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
};

export type NutritionDay = {
  date: string;
  user_id: number;
  totals: MacroValues;
  goals: MacroValues;
  remaining: MacroValues;
  percentages: MacroValues;
};

export type RecipeNutrition = {
  recipe_id: number;
  recipe_name: string;
  servings: number;
  total: MacroValues;
  per_serving: MacroValues;
};

export type RecipeShoppingListMissingIngredient = {
  food_id: number;
  name: string;
  required_quantity: number;
  available_quantity: number;
  missing_quantity: number;
  unit: string;
  action: "created" | "updated" | "covered";
  shopping_item: ShoppingListItem;
};

export type RecipeShoppingListSyncResult = {
  recipe_id: number;
  recipe_name: string;
  mode: RecipeShoppingListMode;
  items: RecipeShoppingListMissingIngredient[];
  missing: RecipeShoppingListMissingIngredient[];
  requires_subrecipe_preparation?: boolean;
};

export type RecipeShoppingListMode = "missing" | "all";

export type RecipePrepareConsumedIngredient = {
  food_id: number;
  name: string;
  quantity: number;
  unit: string;
};

export type RecipePrepareOptions = {
  subrecipes: { recipe_id: number; recipe_name: string }[];
};

export type RecipePrepareResult = {
  recipe_id: number;
  recipe_name: string;
  prepared_quantity: number;
  prepared_unit: string;
  inventory_item: InventoryItem;
  consumed: RecipePrepareConsumedIngredient[];
};

export type ShoppingListItem = {
  id: number;
  name: string;
  food_id?: number | null;
  inventory_item_id?: number | null;
  quantity: number;
  unit: string;
  store?: string | null;
  is_checked: boolean;
  notes?: string | null;
  food?: Food | null;
  inventory_item?: InventoryItem | null;
  created_at: string;
  updated_at: string;
};

export type InventoryShoppingListItemCreate = {
  quantity?: number | null;
  notes?: string | null;
};

export type ShoppingListInventoryUnknownAction =
  | "ask"
  | "create"
  | "delete"
  | "keep";

export type ShoppingListInventoryImportRequest = {
  purchase_date?: string;
  unknown_item_action?: ShoppingListInventoryUnknownAction;
};

export type ShoppingListInventoryImportResult = {
  imported_count: number;
  created_inventory_items: InventoryItem[];
  updated_inventory_items: InventoryItem[];
  deleted_shopping_item_ids: number[];
  kept_shopping_item_ids: number[];
  unknown_items: ShoppingListItem[];
  requires_decision: boolean;
  message: string;
};

export type CalendarTrainingPlan = Pick<TrainingPlan, "id" | "name" | "notes" | "user_id">;

export type CalendarEvent = {
  id: number;
  title: string;
  description?: string | null;
  start_at: string;
  end_at?: string | null;
  location?: string | null;
  entry_type: "event" | "task";
  all_day: boolean;
  is_completed: boolean;
  recurrence_frequency:
    | "none"
    | "daily"
    | "weekly"
    | "weekdays"
    | "weekends"
    | "monthly"
    | "yearly"
    | "cycle";
  recurrence_interval: number;
  recurrence_until?: string | null;
  occurrences_deleted_from?: string | null;
  cycle_training_days?: number;
  cycle_rest_days?: number;
  training_plan_id?: number | null;
  training_plan?: CalendarTrainingPlan | null;
  training_plan_ids?: number[];
  training_plans?: CalendarTrainingPlan[];
  shifts?: CalendarEventShift[];
  user_id?: number | null;
  group_id?: number | null;
  group?: CalendarGroup | null;
  exclusions: CalendarEventExclusion[];
  created_at: string;
  updated_at: string;
  ics_uid?: string | null;
  is_ics?: boolean;
  ics_is_series?: boolean;
  ics_occurrence_start_utc?: string | null;
};

export type CalendarEventCreate = Omit<
  CalendarEvent,
  "id" | "created_at" | "updated_at" | "group" | "exclusions" | "training_plan" | "training_plans" | "shifts" | "ics_uid" | "is_ics" | "ics_is_series" | "ics_occurrence_start_utc" | "occurrences_deleted_from"
>;

export type CalendarEventUpdate = Partial<CalendarEventCreate>;

export type CalendarEventExclusion = {
  id: number;
  event_id: number;
  occurrence_start_at: string;
};

export type CalendarEventShift = {
  id: number;
  event_id: number;
  occurrence_start_at: string;
  days: number;
  direction?: "delay" | "advance";
};

export type CalendarGroup = {
  id: number;
  name: string;
  color: string;
  suppresses_group_ids: number[];
  hide_from_dashboard_and_month: boolean;
  user_id?: number | null;
  created_at?: string;
  updated_at?: string;
};

export type CalendarGroupCreate = Omit<
  CalendarGroup,
  "id" | "created_at" | "updated_at"
>;

export type CalendarGroupUpdate = Partial<CalendarGroupCreate>;

export type MealLogCreate = {
  deduct_inventory?: boolean;
  booking_key?: string;
  eaten_at: string;
  meal_type?: string | null;
  quantity: number;
  unit: string;
  notes?: string | null;
  user_id?: number | null;
  food_id?: number | null;
  recipe_id?: number | null;
  quick_add_name?: string | null;
  quick_calories?: number | null;
  quick_protein?: number | null;
  quick_fat?: number | null;
  quick_carbs?: number | null;
  meal_source?: string;
  planned_inventory_deduction?: boolean;
  inventory_deducted_at?: string | null;
};

export type MealLog = MealLogCreate & {
  id: number;
  created_at: string;
  updated_at: string;
  food?: Pick<
    Food,
    | "id"
    | "name"
    | "brand"
    | "serving_size"
    | "serving_unit"
    | "calories_per_100g"
    | "protein_per_100g"
    | "fat_per_100g"
    | "carbs_per_100g"
  > | null;
  recipe?: Pick<Recipe, "id" | "name" | "emoji" | "servings"> | null;
};

export type MealLogUpdate = Partial<MealLogCreate>;

export type MealPrepSelection = {
  day: string;
  meal_type: "breakfast" | "lunch" | "dinner";
};

export type WeightEntry = {
  id: number;
  measured_at: string;
  weight_kg: number;
  notes?: string | null;
  user_id?: number | null;
  user?: User;
  created_at: string;
  updated_at: string;
};

export type WeightEntryCreate = {
  measured_at: string;
  weight_kg: number;
  notes?: string | null;
  user_id?: number | null;
};

export type WeightEntryUpdate = Partial<WeightEntryCreate>;

export type TrainingExerciseDefinition = {
  id: number;
  name: string;
  notes?: string | null;
  user_id?: number | null;
  created_at: string;
  updated_at: string;
};

export type TrainingExerciseDefinitionValues = {
  name: string;
  notes?: string | null;
};

export type TrainingExercise = {
  id: number;
  plan_id: number;
  exercise_definition_id?: number | null;
  exercise_definition?: TrainingExerciseDefinition | null;
  archived?: boolean;
  default_set_count?: number;
  name: string;
  notes?: string | null;
  position: number;
  created_at: string;
  updated_at: string;
};

export type TrainingExerciseCreate = (
  | { name: string; exercise_definition_id?: never }
  | { name?: never; exercise_definition_id: number }
) & {
  default_set_count?: number;
  notes?: string | null;
  position?: number;
};

export type TrainingExerciseUpdate = {
  default_set_count?: number;
  exercise_definition_id?: number;
  name?: string;
  notes?: string | null;
  position?: number;
};

export type TrainingPlan = {
  id: number;
  name: string;
  notes?: string | null;
  user_id?: number | null;
  user?: User | null;
  exercises: TrainingExercise[];
  created_at: string;
  updated_at: string;
};

export type TrainingPlanCreate = {
  name: string;
  notes?: string | null;
  user_id?: number | null;
  exercises?: TrainingExerciseCreate[];
};

export type TrainingPlanUpdate = Partial<Omit<TrainingPlanCreate, "exercises">>;

export type TrainingSessionSetCreate = {
  exercise_id: number;
  alternative_exercise_definition_id?: number | null;
  alternative_exercise_name?: string | null;
  set_index: number;
  weight_kg: number;
  reps: number;
  notes?: string | null;
};

export type TrainingSessionSet = TrainingSessionSetCreate & {
  id: number;
  session_id: number;
  exercise: TrainingExercise;
  alternative_exercise_definition?: TrainingExerciseDefinition | null;
  created_at: string;
  updated_at: string;
};

export type TrainingSession = {
  id: number;
  trained_at: string;
  notes?: string | null;
  user_id?: number | null;
  user?: User | null;
  plan_id: number;
  calendar_event_id?: number | null;
  calendar_occurrence_start_at?: string | null;
  plan: Omit<TrainingPlan, "exercises" | "created_at" | "updated_at">;
  sets: TrainingSessionSet[];
  created_at: string;
  updated_at: string;
};

export type TrainingSessionCreate = {
  trained_at: string;
  notes?: string | null;
  user_id?: number | null;
  plan_id: number;
  calendar_event_id?: number | null;
  calendar_occurrence_start_at?: string | null;
  sets: TrainingSessionSetCreate[];
};

export type TrainingSessionUpdate = Partial<TrainingSessionCreate>;

export type TrainingExerciseResult = {
  set_id: number;
  session_id: number;
  plan_id: number;
  plan_name: string;
  trained_at: string;
  exercise_id: number;
  exercise_name: string;
  alternative_exercise_definition_id?: number | null;
  alternative_exercise_definition?: TrainingExerciseDefinition | null;
  alternative_exercise_name?: string | null;
  set_index: number;
  weight_kg: number;
  reps: number;
  volume: number;
  notes?: string | null;
};

export type TrainingResultSort =
  | "date-desc"
  | "weight-desc"
  | "reps-desc"
  | "volume-desc";

export type MealInventoryDeductionItem = {
  food_id: number;
  name: string;
  quantity: number;
  unit: string;
};

export type MealInventoryDeductionResult = {
  meal_log: MealLog;
  consumed: MealInventoryDeductionItem[];
};

export type FoodStockLevel = {
  food_id: number;
  name: string;
  emoji: string;
  brand?: string | null;
  quantity: number;
  unit: string;
  minimum_quantity: number;
  missing_quantity: number;
  inventory_item_id?: number | null;
};

export type InventoryWarnings = {
  low_stock: FoodStockLevel[];
  expiring_soon: InventoryItem[];
  expired: InventoryItem[];
};

export type CsvImportResult = {
  directory: string;
  dry_run: boolean;
  imported: Record<string, Record<string, number>>;
  warnings: string[];
};

export type DatabaseImportResult = {
  filename: string;
  backup_path?: string | null;
  imported_tables: Record<string, number>;
  message: string;
  training_rows: number;
  warnings: string[];
};

export type DatabaseImportOptions = {
  mode: "full" | "selected";
  groups: string[];
};

export type DatabaseImportPreview = {
  filename: string;
  groups: { key: string; label: string; rows: number }[];
  warnings: string[];
};

export type RecipeImportPreview = {
  filename: string;
  recipes: { id: number; name: string }[];
  warnings: string[];
};

export type RecipeImportResult = {
  filename: string;
  imported_count: number;
  message: string;
  warnings: string[];
};

export type ReceiptImportStatus = "ready" | "needs_review" | "ignored";

export type ReceiptFoodSuggestion = {
  food: Food;
  score: number;
};

export type ReceiptImportPreviewItem = {
  source_index: number;
  raw_name: string;
  name: string;
  quantity: number;
  unit: string;
  unit_price?: number | null;
  total_price?: number | null;
  tax_class?: string | null;
  status: ReceiptImportStatus;
  review_reason?: string | null;
  matched_food_id?: number | null;
  matched_food?: Food | null;
  suggestions: ReceiptFoodSuggestion[];
};

export type ReceiptImportPreview = {
  receipt_id: string;
  filename: string;
  receipt_date?: string | null;
  store_name?: string | null;
  total?: number | null;
  items: ReceiptImportPreviewItem[];
  imported_count: number;
  review_count: number;
  ignored_count: number;
  warnings: string[];
};

export type ReceiptImportBookItem = {
  source_index: number;
  raw_name: string;
  name: string;
  food_id?: number | null;
  quantity: number | string;
  unit: string;
  unit_price?: number | string | null;
  total_price?: number | string | null;
  storage_location?: string | null;
  book: boolean;
};

export type ReceiptImportBookRequest = {
  receipt_id?: string;
  purchase_date: string;
  default_storage_location?: string | null;
  items: ReceiptImportBookItem[];
};

export type ReceiptImportBookResult = {
  booked_count: number;
  skipped_count: number;
  inventory_items: InventoryItem[];
  warnings: string[];
};

type RequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;
  const body =
    options.body === undefined || isFormData
      ? (options.body as BodyInit | undefined)
      : JSON.stringify(options.body);
  if (body !== undefined && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(apiUrl(path), {
    ...options,
    headers,
    body,
  });

  return readJsonResponse<T>(response);
}

export function getDashboardSummary() {
  return request<DashboardSummary>("/dashboard/summary");
}

export function getUsers() {
  return loadAllPages((skip, limit) => request<User[]>(`/users?skip=${skip}&limit=${limit}`));
}

export function createUser(user: UserCreate) {
  return request<User>("/users", {
    method: "POST",
    body: user,
  });
}

export function updateUser(id: number, user: UserUpdate) {
  return request<User>(`/users/${id}`, {
    method: "PATCH",
    body: user,
  });
}

export function deleteUser(id: number) {
  return request<void>(`/users/${id}`, {
    method: "DELETE",
  });
}

export function getInventory() {
  return request<InventoryItem[]>("/inventory");
}

export function createInventoryItem(item: Omit<Partial<InventoryItem>, "id">) {
  return request<InventoryItem>("/inventory", {
    method: "POST",
    body: item,
  });
}

export function updateInventoryItem(
  id: number,
  item: Omit<Partial<InventoryItem>, "id"> & { expected_updated_at: string },
) {
  return request<InventoryItem>(`/inventory/${id}`, {
    method: "PUT",
    body: item,
  });
}

export function deleteInventoryItem(id: number, expectedUpdatedAt?: string) {
  const query = expectedUpdatedAt ? `?${new URLSearchParams({ expected_updated_at: expectedUpdatedAt })}` : "";
  return request<void>(`/inventory/${id}${query}`, {
    method: "DELETE",
  });
}

export function increaseInventoryItem(id: number, amount: number) {
  return request<InventoryItem>(`/inventory/${id}/increase`, {
    method: "POST",
    body: { amount },
  });
}

export function decreaseInventoryItem(id: number, amount: number) {
  return request<InventoryItem>(`/inventory/${id}/decrease`, {
    method: "POST",
    body: { amount },
  });
}

export function getInventoryWarnings(days = 7) {
  return request<InventoryWarnings>(`/inventory/warnings?days=${days}`);
}

export function getProductGroups() {
  return loadAllPages((skip, limit) => request<ProductGroup[]>(`/product-groups?skip=${skip}&limit=${limit}`));
}

export function createProductGroup(group: ProductGroupCreate) {
  return request<ProductGroup>("/product-groups", {
    method: "POST",
    body: group,
  });
}

export function updateProductGroup(id: number, group: ProductGroupUpdate) {
  return request<ProductGroup>(`/product-groups/${id}`, {
    method: "PATCH",
    body: group,
  });
}

export function deleteProductGroup(id: number) {
  return request<void>(`/product-groups/${id}`, {
    method: "DELETE",
  });
}

export function getProductUnits() {
  return loadAllPages((skip, limit) => request<ProductUnit[]>(`/product-units?skip=${skip}&limit=${limit}`));
}

export function createProductUnit(unit: ProductUnitCreate) {
  return request<ProductUnit>("/product-units", {
    method: "POST",
    body: unit,
  });
}

export function updateProductUnit(id: number, unit: ProductUnitUpdate) {
  return request<ProductUnit>(`/product-units/${id}`, {
    method: "PATCH",
    body: unit,
  });
}

export function deleteProductUnit(id: number) {
  return request<void>(`/product-units/${id}`, {
    method: "DELETE",
  });
}

export function getFoods() {
  return loadAllPages((skip, limit) => request<Food[]>(`/foods?skip=${skip}&limit=${limit}`));
}

export function lookupFoodByBarcode(barcode: string) {
  return request<FoodBarcodeLookup>(
    `/foods/barcode/${encodeURIComponent(barcode)}`,
    { method: "POST" },
  );
}

export function previewFoodByBarcode(barcode: string) {
  return request<FoodBarcodePreview>(
    `/foods/barcode/${encodeURIComponent(barcode)}/preview`,
  );
}

export function createFood(food: FoodCreatePayload) {
  return request<Food>("/foods", {
    method: "POST",
    body: food,
  });
}

export function updateFood(id: number, food: FoodCreatePayload) {
  return request<Food>(`/foods/${id}`, {
    method: "PATCH",
    body: food,
  });
}

export function deleteFood(id: number, keepReference = false) {
  const query = keepReference ? "?keep_reference=true" : "";
  return request<void>(`/foods/${id}${query}`, {
    method: "DELETE",
  });
}

export function getStorageLocations() {
  return request<StorageLocation[]>("/storage-locations");
}

export function createStorageLocation(location: StorageLocationCreate) {
  return request<StorageLocation>("/storage-locations", {
    method: "POST",
    body: location,
  });
}

export function updateStorageLocation(
  id: number,
  location: StorageLocationUpdate,
) {
  return request<StorageLocation>(`/storage-locations/${id}`, {
    method: "PATCH",
    body: location,
  });
}

export function deleteStorageLocation(id: number) {
  return request<void>(`/storage-locations/${id}`, {
    method: "DELETE",
  });
}

export async function getRecipes() {
  // Keep newly imported/duplicated recipes visible even beyond the API's
  // default page. The recipe editor resolves its ingredients from this list.
  const recipes: Recipe[] = [];
  const pageSize = 500;
  while (true) {
    const page = await request<Recipe[]>(`/recipes?skip=${recipes.length}&limit=${pageSize}`);
    recipes.push(...page);
    if (page.length < pageSize) return recipes;
  }
}

export function createRecipe(recipe: RecipeCreate) {
  return request<Recipe>("/recipes", {
    method: "POST",
    body: recipe,
  });
}

export function duplicateRecipe(id: number) {
  return request<Recipe>(`/recipes/${id}/duplicate`, { method: "POST" });
}

export function updateRecipe(id: number, recipe: RecipeUpdate) {
  return request<Recipe>(`/recipes/${id}`, {
    method: "PATCH",
    body: recipe,
  });
}

export function deleteRecipe(id: number, keepReference = false) {
  const query = keepReference ? "?keep_reference=true" : "";
  return request<void>(`/recipes/${id}${query}`, {
    method: "DELETE",
  });
}

export function createRecipeIngredient(
  recipeId: number,
  ingredient: RecipeIngredientCreate,
) {
  return request<RecipeIngredient>(`/recipes/${recipeId}/ingredients`, {
    method: "POST",
    body: ingredient,
  });
}

export function deleteRecipeIngredient(id: number) {
  return request<void>(`/recipes/ingredients/${id}`, {
    method: "DELETE",
  });
}

export function updateRecipeIngredient(
  id: number,
  ingredient: RecipeIngredientUpdate,
) {
  return request<RecipeIngredient>(`/recipes/ingredients/${id}`, {
    method: "PATCH",
    body: ingredient,
  });
}

export function getRecipeNutrition(recipeId: number) {
  return request<RecipeNutrition>(`/nutrition/recipes/${recipeId}`);
}

export function syncRecipeShoppingList(recipeId: number, mode: RecipeShoppingListMode = "missing") {
  return request<RecipeShoppingListSyncResult>(
    `/recipes/${recipeId}/sync-shopping-list`,
    {
      method: "POST",
      body: { mode },
    },
  );
}

export function getRecipePrepareOptions(recipeId: number) {
  return request<RecipePrepareOptions>(`/recipes/${recipeId}/prepare-options`);
}

export function prepareRecipe(recipeId: number, prepareSubrecipes = false) {
  return request<RecipePrepareResult>(`/recipes/${recipeId}/prepare`, {
    method: "POST",
    body: { prepare_subrecipes: prepareSubrecipes },
  });
}

export function getNutritionDay(userId: number, date: string) {
  return request<NutritionDay>(`/nutrition/day?user_id=${userId}&date=${date}`);
}

export type WeightHistoryDay = {
  day: string;
  weight_kg: number | null;
  trend_kg: number | null;
  trend_source: "imported" | "calculated" | null;
};

export type EnergyBalance = {
  start_day: string;
  as_of: string;
  nutrition_days: number;
  intake_kcal: number | null;
  expenditure_kcal: number | null;
  start_trend_day: string | null;
  current_trend_day: string | null;
  start_trend_kg: number | null;
  current_trend_kg: number | null;
  kcal_per_kg: number;
  history: WeightHistoryDay[];
};

export function getEnergyBalance(userId: number, asOf: string, historyDays: number, signal: AbortSignal) {
  const query = new URLSearchParams({ user_id: String(userId), as_of: asOf, history_days: String(historyDays) });
  return request<EnergyBalance>(`/nutrition/energy-balance?${query}`, { signal });
}

export function createMealLog(mealLog: MealLogCreate) {
  return request<MealLog>("/meals/logs", {
    method: "POST",
    body: mealLog,
  });
}

export function getMealLogs() {
  return loadAllPages((skip, limit) => request<MealLog[]>(`/meals/logs?skip=${skip}&limit=${limit}`));
}

export function planPreparedMeals(plan: {
  recipe_id: number;
  inventory_item_id: number;
  user_id: number;
  start_date: string;
  slots: MealPrepSelection[];
}) {
  return request<MealLog[]>("/meals/logs/plan-prepared", { method: "POST", body: plan });
}

export function updateMealLog(id: number, mealLog: MealLogUpdate) {
  return request<MealLog>(`/meals/logs/${id}`, {
    method: "PATCH",
    body: mealLog,
  });
}

export function deleteMealLog(id: number) {
  return request<void>(`/meals/logs/${id}`, {
    method: "DELETE",
  });
}

export function deductMealLogInventory(id: number) {
  return request<MealInventoryDeductionResult>(
    `/meals/logs/${id}/deduct-inventory`,
    {
      method: "POST",
      body: {},
    },
  );
}

export function getWeightEntries(limit = 500, userId?: number) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (userId !== undefined) {
    params.set("user_id", String(userId));
  }
  return request<WeightEntry[]>(`/weight-entries?${params.toString()}`);
}

export function createWeightEntry(entry: WeightEntryCreate) {
  return request<WeightEntry>("/weight-entries", {
    method: "POST",
    body: entry,
  });
}

export function updateWeightEntry(id: number, entry: WeightEntryUpdate) {
  return request<WeightEntry>(`/weight-entries/${id}`, {
    method: "PATCH",
    body: entry,
  });
}

export function deleteWeightEntry(id: number) {
  return request<void>(`/weight-entries/${id}`, {
    method: "DELETE",
  });
}

export function getTrainingPlans(limit = 500, userId?: number) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (userId !== undefined) {
    params.set("user_id", String(userId));
  }
  return request<TrainingPlan[]>(`/training/plans?${params.toString()}`);
}

export function createTrainingPlan(plan: TrainingPlanCreate) {
  return request<TrainingPlan>("/training/plans", {
    method: "POST",
    body: plan,
  });
}

export function updateTrainingPlan(id: number, plan: TrainingPlanUpdate) {
  return request<TrainingPlan>(`/training/plans/${id}`, {
    method: "PATCH",
    body: plan,
  });
}

export function deleteTrainingPlan(id: number) {
  return request<void>(`/training/plans/${id}`, {
    method: "DELETE",
  });
}

export function getAllTrainingExerciseDefinitions(userId: number) {
  return loadAllPages((skip, limit) => {
    const params = new URLSearchParams({ skip: String(skip), limit: String(limit), user_id: String(userId) });
    return request<TrainingExerciseDefinition[]>(`/training/exercise-definitions?${params}`);
  });
}

export function createTrainingExerciseDefinition(userId: number, values: TrainingExerciseDefinitionValues) {
  return request<TrainingExerciseDefinition>("/training/exercise-definitions", {
    method: "POST",
    body: { ...values, user_id: userId },
  });
}

export function updateTrainingExerciseDefinition(id: number, values: TrainingExerciseDefinitionValues) {
  return request<TrainingExerciseDefinition>(`/training/exercise-definitions/${id}`, {
    method: "PATCH",
    body: values,
  });
}

export function deleteTrainingExerciseDefinition(id: number) {
  return request<void>(`/training/exercise-definitions/${id}`, {
    method: "DELETE",
  });
}

export function createTrainingExercise(
  planId: number,
  exercise: TrainingExerciseCreate,
) {
  return request<TrainingExercise>(`/training/plans/${planId}/exercises`, {
    method: "POST",
    body: exercise,
  });
}

export function updateTrainingExercise(
  id: number,
  exercise: TrainingExerciseUpdate,
) {
  return request<TrainingExercise>(`/training/exercises/${id}`, {
    method: "PATCH",
    body: exercise,
  });
}

export function deleteTrainingExercise(id: number) {
  return request<void>(`/training/exercises/${id}`, {
    method: "DELETE",
  });
}

export function getTrainingSessions(limit = 500, userId?: number, skip?: number) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (userId !== undefined) {
    params.set("user_id", String(userId));
  }
  if (skip !== undefined) {
    params.set("skip", String(skip));
  }
  return request<TrainingSession[]>(`/training/sessions?${params.toString()}`);
}

export function getAllTrainingSessions(userId: number) {
  return loadAllPages((skip, limit) => getTrainingSessions(limit, userId, skip));
}

export function createTrainingSession(session: TrainingSessionCreate) {
  return request<TrainingSession>("/training/sessions", {
    method: "POST",
    body: session,
  });
}

export function updateTrainingSession(
  id: number,
  session: TrainingSessionUpdate,
) {
  return request<TrainingSession>(`/training/sessions/${id}`, {
    method: "PATCH",
    body: session,
  });
}

export function deleteTrainingSession(id: number) {
  return request<void>(`/training/sessions/${id}`, {
    method: "DELETE",
  });
}

export function getTrainingExerciseResults(
  exerciseId: number,
  sort: TrainingResultSort = "date-desc",
  userId?: number,
) {
  const params = new URLSearchParams({ sort });
  if (userId !== undefined) {
    params.set("user_id", String(userId));
  }
  return request<TrainingExerciseResult[]>(
    `/training/exercises/${exerciseId}/results?${params.toString()}`,
  );
}

export function getShoppingList() {
  return loadAllPages((skip, limit) => request<ShoppingListItem[]>(`/shopping-list?skip=${skip}&limit=${limit}`));
}

export function createShoppingListItem(
  item: Omit<Partial<ShoppingListItem>, "id">,
) {
  return request<ShoppingListItem>("/shopping-list", {
    method: "POST",
    body: item,
  });
}

export function updateShoppingListItem(
  id: number,
  item: Omit<
    Partial<ShoppingListItem>,
    "id" | "food" | "inventory_item" | "created_at" | "updated_at"
  >,
) {
  return request<ShoppingListItem>(`/shopping-list/${id}`, {
    method: "PUT",
    body: item,
  });
}

export function addInventoryItemToShoppingList(
  inventoryItemId: number,
  item: InventoryShoppingListItemCreate,
) {
  return request<ShoppingListItem>(
    `/shopping-list/from-inventory/${inventoryItemId}`,
    {
      method: "POST",
      body: item,
    },
  );
}

export function checkShoppingListItem(id: number) {
  return request<ShoppingListItem>(`/shopping-list/${id}/check`, {
    method: "POST",
  });
}

export function uncheckShoppingListItem(id: number) {
  return request<ShoppingListItem>(`/shopping-list/${id}/uncheck`, {
    method: "POST",
  });
}

export function deleteShoppingListItem(id: number) {
  return request<void>(`/shopping-list/${id}`, {
    method: "DELETE",
  });
}

export function generateShoppingListFromLowStock() {
  return request<ShoppingListItem[]>("/shopping-list/generate-from-low-stock", {
    method: "POST",
  });
}

export function importShoppingListToInventory(
  requestBody: ShoppingListInventoryImportRequest = {},
) {
  return request<ShoppingListInventoryImportResult>(
    "/shopping-list/import-to-inventory",
    {
      method: "POST",
      body: requestBody,
    },
  );
}

export function getCalendarEvents() {
  return loadAllPages((skip, limit) => request<CalendarEvent[]>(`/calendar/events?skip=${skip}&limit=${limit}`));
}

export function getIcsOccurrences(start: string, end: string, timezone: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ start, end, timezone });
  return request<CalendarEvent[]>(`/calendar/ics/occurrences?${params}`, { signal });
}

export type CalendarIcsImportResult = { imported_count: number; updated_count: number; skipped_count: number; warnings: string[] };

export async function importCalendarIcs(file: File, timezone: string, userId: number, groupId: number | null) {
  if (!file.name.toLowerCase().endsWith(".ics") || file.size > 2_000_000) {
    throw new Error("Bitte eine .ics-Datei mit maximal 2 MB auswählen.");
  }
  const content = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  return request<CalendarIcsImportResult>("/calendar/ics/import", {
    method: "POST", body: { filename: file.name, content, timezone, user_id: userId, group_id: groupId },
  });
}

export function exportCalendarIcs(start: string, end: string, timezone: string) {
  return exportFile(`/calendar/ics/export?${new URLSearchParams({ start, end, timezone })}`);
}

export function getCalendarGroups() {
  return request<CalendarGroup[]>("/calendar/groups?limit=500");
}

export function importGrocyCsv(dryRun = false) {
  return request<CsvImportResult>("/imports/grocy-csv", {
    method: "POST",
    body: { dry_run: dryRun },
  });
}

export function importGrocyCsvUpload(files: File[], dryRun = false) {
  const body = new FormData();
  files.forEach((file) => body.append("files", file));
  body.set("dry_run", String(dryRun));

  return request<CsvImportResult>("/imports/grocy-csv/upload", {
    method: "POST",
    body,
  });
}

async function exportFile(path: string) {
  const response = await fetch(apiUrl(path));
  if (!response.ok) {
    let message = `${response.status} ${response.statusText}`;
    try {
      const payload = await response.json();
      if (typeof payload.detail === "string") {
        message = payload.detail;
      }
    } catch {
      // Keep the HTTP status when the backend sends an empty error body.
    }
    throw new Error(message);
  }

  return response.blob();
}

export function exportDatabaseBackup() {
  return exportFile("/database/export");
}

export function resetDatabase() {
  return request<void>("/database/reset", {
    method: "POST",
    body: { confirmation: "ALLE DATEN LOESCHEN" },
  });
}

export function exportRecipeBackup(recipeId: number) {
  return exportFile(`/recipes/${recipeId}/export`);
}

export function previewRecipeImport(file: File) {
  const body = new FormData();
  body.set("file", file);
  return request<RecipeImportPreview>("/recipes/import/preview", { method: "POST", body });
}

export function importRecipes(file: File, recipeIds: number[]) {
  const body = new FormData();
  body.set("file", file);
  body.set("recipe_ids", JSON.stringify(recipeIds));
  return request<RecipeImportResult>("/recipes/import", { method: "POST", body });
}

export function previewDatabaseBackup(file: File) {
  const body = new FormData();
  body.set("file", file);
  return request<DatabaseImportPreview>("/database/preview", { method: "POST", body });
}

export function importDatabaseBackup(file: File, options: DatabaseImportOptions) {
  const body = new FormData();
  body.set("file", file);
  body.set("mode", options.mode);
  body.set("groups", JSON.stringify(options.groups));

  return request<DatabaseImportResult>("/database/import", {
    method: "POST",
    body,
  });
}

export function previewReceiptImport(filename: string, contentBase64: string) {
  return request<ReceiptImportPreview>("/imports/receipt/preview", {
    method: "POST",
    body: {
      filename,
      content_base64: contentBase64,
    },
  });
}

export function bookReceiptImport(requestBody: ReceiptImportBookRequest) {
  return request<ReceiptImportBookResult>("/imports/receipt/book", {
    method: "POST",
    body: requestBody,
  });
}

export function createCalendarEvent(event: CalendarEventCreate) {
  return request<CalendarEvent>("/calendar/events", {
    method: "POST",
    body: event,
  });
}

export function updateCalendarEvent(id: number, event: CalendarEventUpdate) {
  return request<CalendarEvent>(`/calendar/events/${id}`, {
    method: "PATCH",
    body: event,
  });
}

export function deleteCalendarEvent(id: number) {
  return request<void>(`/calendar/events/${id}`, {
    method: "DELETE",
  });
}

export function truncateCalendarSeries(id: number, cutoff: string) {
  return request<void>(`/calendar/events/${id}/truncate`, {
    method: "POST",
    body: { cutoff },
  });
}

export function excludeCalendarOccurrence(id: number, occurrenceStartAt: string) {
  return request<CalendarEventExclusion>(`/calendar/events/${id}/exclusions`, {
    method: "POST",
    body: { occurrence_start_at: occurrenceStartAt },
  });
}

export function skipCalendarOccurrence(id: number, occurrenceStartAt: string) {
  return request<CalendarEvent>(`/calendar/events/${id}/skip`, {
    method: "POST",
    body: { occurrence_start_at: occurrenceStartAt },
  });
}

export function advanceCalendarOccurrence(id: number, occurrenceStartAt: string) {
  return request<CalendarEvent>(`/calendar/events/${id}/advance`, {
    method: "POST",
    body: { occurrence_start_at: occurrenceStartAt },
  });
}

export function undoCalendarShift(id: number, shiftId: number) {
  return request<CalendarEvent>(`/calendar/events/${id}/shifts/${shiftId}`, {
    method: "DELETE",
  });
}

export function createCalendarGroup(group: CalendarGroupCreate) {
  return request<CalendarGroup>("/calendar/groups", {
    method: "POST",
    body: group,
  });
}

export function updateCalendarGroup(id: number, group: CalendarGroupUpdate) {
  return request<CalendarGroup>(`/calendar/groups/${id}`, {
    method: "PATCH",
    body: group,
  });
}

export function deleteCalendarGroup(id: number) {
  return request<void>(`/calendar/groups/${id}`, {
    method: "DELETE",
  });
}
