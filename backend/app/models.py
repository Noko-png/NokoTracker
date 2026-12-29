from datetime import date, datetime, timedelta

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .database import Base


class TimestampMixin:
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
        nullable=False,
    )


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(120), unique=True, nullable=False, index=True)
    # Retained only to read old backups; never used as a credential.
    password = Column(String(255), nullable=False, default="!")
    home_assistant_user_id = Column(String(128), nullable=True, unique=True)
    theme = Column(String(32), default="light", nullable=False)
    daily_calories = Column(Float, default=2500.0, nullable=False)
    protein_percent = Column(Float, default=25.0, nullable=False)
    fat_percent = Column(Float, default=30.0, nullable=False)
    carbs_percent = Column(Float, default=45.0, nullable=False)
    target_weight_kg = Column(Float, nullable=True)
    target_weight_date = Column(Date, nullable=True)

    calendar_events = relationship(
        "CalendarEvent",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    calendar_groups = relationship(
        "CalendarGroup",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    recipes = relationship("Recipe", back_populates="created_by")
    meal_logs = relationship(
        "MealLog",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    weight_entries = relationship(
        "WeightEntry",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    training_plans = relationship(
        "TrainingPlan",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    training_exercise_definitions = relationship(
        "TrainingExerciseDefinition",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    training_sessions = relationship(
        "TrainingSession",
        back_populates="user",
        cascade="all, delete-orphan",
    )

    __table_args__ = (
        CheckConstraint("daily_calories > 0", name="ck_users_daily_calories_positive"),
        CheckConstraint("protein_percent >= 0", name="ck_users_protein_percent_non_negative"),
        CheckConstraint("fat_percent >= 0", name="ck_users_fat_percent_non_negative"),
        CheckConstraint("carbs_percent >= 0", name="ck_users_carbs_percent_non_negative"),
    )


class CalendarGroup(TimestampMixin, Base):
    __tablename__ = "calendar_groups"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False, index=True)
    color = Column(String(32), default="#2563eb", nullable=False)
    suppresses_group_ids = Column(JSON, default=list, nullable=False)
    hide_from_dashboard_and_month = Column(Boolean, default=False, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)

    user = relationship("User", back_populates="calendar_groups")
    calendar_events = relationship("CalendarEvent", back_populates="group")


class CalendarEvent(TimestampMixin, Base):
    __tablename__ = "calendar_events"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    start_at = Column(DateTime(timezone=True), nullable=False, index=True)
    end_at = Column(DateTime(timezone=True), nullable=True, index=True)
    location = Column(String(255), nullable=True)
    ics_uid = Column(String(1024), nullable=True, index=True)
    ics_source = Column(Text, nullable=True)
    ics_timezone = Column(String(64), nullable=True)
    entry_type = Column(String(32), default="event", nullable=False, index=True)
    all_day = Column(Boolean, default=False, nullable=False)
    is_completed = Column(Boolean, default=False, nullable=False, index=True)
    recurrence_frequency = Column(String(32), default="none", nullable=False, index=True)
    recurrence_interval = Column(Integer, default=1, nullable=False)
    recurrence_until = Column(DateTime(timezone=True), nullable=True, index=True)
    occurrences_deleted_from = Column(DateTime(timezone=True), nullable=True)
    cycle_training_days = Column(Integer, default=2, server_default="2", nullable=False)
    cycle_rest_days = Column(Integer, default=1, server_default="1", nullable=False)
    training_plan_id = Column(Integer, ForeignKey("training_plans.id", ondelete="SET NULL"), nullable=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    group_id = Column(
        Integer,
        ForeignKey("calendar_groups.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    user = relationship("User", back_populates="calendar_events")
    group = relationship("CalendarGroup", back_populates="calendar_events")
    training_plan = relationship("TrainingPlan", back_populates="calendar_events")
    training_plan_links = relationship(
        "CalendarEventTrainingPlan",
        back_populates="event",
        cascade="all, delete-orphan",
        order_by="CalendarEventTrainingPlan.position",
        lazy="selectin",
    )
    shifts = relationship(
        "CalendarEventShift", back_populates="event", cascade="all, delete-orphan",
        order_by="CalendarEventShift.id",
    )
    training_sessions = relationship("TrainingSession", back_populates="calendar_event")
    exclusions = relationship(
        "CalendarEventExclusion",
        back_populates="event",
        cascade="all, delete-orphan",
        order_by="CalendarEventExclusion.occurrence_start_at",
    )

    __table_args__ = (
        CheckConstraint("recurrence_interval >= 1", name="ck_calendar_recurrence_interval_positive"),
        CheckConstraint("cycle_training_days BETWEEN 1 AND 31", name="ck_calendar_cycle_training_days"),
        CheckConstraint("cycle_rest_days BETWEEN 1 AND 31", name="ck_calendar_cycle_rest_days"),
    )

    @property
    def is_ics(self):
        return bool(self.ics_source)

    @property
    def ics_is_series(self):
        return bool(self.ics_source and any(
            line.startswith(("RRULE:", "RDATE:", "RDATE;", "RECURRENCE-ID:", "RECURRENCE-ID;"))
            for line in self.ics_source.splitlines()
        ))

    @property
    def training_plan_ids(self):
        if self.training_plan_links:
            return [link.plan_id for link in self.training_plan_links]
        return [self.training_plan_id] if self.training_plan_id is not None else []

    @property
    def training_plans(self):
        if self.training_plan_links:
            return [link.plan for link in self.training_plan_links if link.plan is not None]
        return [self.training_plan] if self.training_plan is not None else []


class CalendarEventTrainingPlan(Base):
    __tablename__ = "calendar_event_training_plans"

    id = Column(Integer, primary_key=True)
    event_id = Column(Integer, ForeignKey("calendar_events.id", ondelete="CASCADE"), nullable=False, index=True)
    plan_id = Column(Integer, ForeignKey("training_plans.id", ondelete="RESTRICT"), nullable=False, index=True)
    position = Column(Integer, nullable=False)
    event = relationship("CalendarEvent", back_populates="training_plan_links")
    plan = relationship("TrainingPlan", lazy="selectin")

    __table_args__ = (
        UniqueConstraint("event_id", "position", name="uq_calendar_event_training_plan_position"),
        CheckConstraint("position BETWEEN 0 AND 30", name="ck_calendar_event_training_plan_position"),
    )


class CalendarEventExclusion(Base):
    __tablename__ = "calendar_event_exclusions"

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(
        Integer,
        ForeignKey("calendar_events.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    occurrence_start_at = Column(DateTime(timezone=True), nullable=False, index=True)

    event = relationship("CalendarEvent", back_populates="exclusions")

    __table_args__ = (
        UniqueConstraint(
            "event_id",
            "occurrence_start_at",
            name="uq_calendar_event_exclusion_occurrence",
        ),
    )


class CalendarEventShift(Base):
    __tablename__ = "calendar_event_shifts"

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(Integer, ForeignKey("calendar_events.id", ondelete="CASCADE"), nullable=False, index=True)
    occurrence_start_at = Column(DateTime(timezone=True), nullable=False)
    days = Column(Integer, default=1, nullable=False)
    direction = Column(String(7), default="delay", server_default="delay", nullable=False)
    event = relationship("CalendarEvent", back_populates="shifts")

    __table_args__ = (
        CheckConstraint("days >= 1", name="ck_calendar_shift_days_positive"),
        CheckConstraint("direction IN ('delay','advance')", name="ck_calendar_shift_direction"),
    )

    @property
    def day_delta(self) -> timedelta:
        return timedelta(days=-self.days if self.direction == "advance" else self.days)


class Food(TimestampMixin, Base):
    __tablename__ = "foods"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False, index=True)
    is_archived = Column(Boolean, default=False, nullable=False, index=True)
    emoji = Column(String(32), default="🍽️", nullable=False)
    brand = Column(String(160), nullable=True)
    category = Column(String(120), nullable=True, index=True)
    storage_location = Column(String(120), nullable=True, index=True)
    product_group_id = Column(
        Integer,
        ForeignKey("product_groups.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    product_unit_id = Column(
        Integer,
        ForeignKey("product_units.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    minimum_quantity = Column(Float, default=0.0, nullable=False)
    barcode = Column(String(128), nullable=True, index=True)
    purchase_date = Column(Date, default=date.today, nullable=True, index=True)
    expiry_days = Column(Integer, nullable=True)
    price = Column(Float, nullable=True)
    serving_size = Column(Float, default=100.0, nullable=False)
    serving_unit = Column(String(32), default="g", nullable=False)
    calories_per_100g = Column(Float, default=0.0, nullable=False)
    protein_per_100g = Column(Float, default=0.0, nullable=False)
    carbs_per_100g = Column(Float, default=0.0, nullable=False)
    fat_per_100g = Column(Float, default=0.0, nullable=False)

    fiber_per_100g = Column(Float, default=0.0, server_default="0", nullable=False)
    sugar_per_100g = Column(Float, default=0.0, server_default="0", nullable=False)
    caffeine_mg_per_100g = Column(Float, nullable=True)

    product_group = relationship("ProductGroup", back_populates="foods")
    product_unit = relationship("ProductUnit", back_populates="foods")
    conversions = relationship(
        "FoodConversion",
        back_populates="food",
        cascade="all, delete-orphan",
        order_by="FoodConversion.id",
    )
    barcode_entries = relationship(
        "FoodBarcode", back_populates="food", cascade="all, delete-orphan",
        order_by="FoodBarcode.id",
    )
    recipe_ingredients = relationship("RecipeIngredient", back_populates="food")
    inventory_items = relationship("InventoryItem", back_populates="food")
    meal_logs = relationship("MealLog", back_populates="food")
    shopping_items = relationship("ShoppingListItem", back_populates="food")

    @property
    def barcodes(self):
        # Keep old databases and clients using the single primary barcode valid.
        return list(dict.fromkeys(code for code in [self.barcode, *(entry.barcode for entry in self.barcode_entries)] if code))

    __table_args__ = (
        UniqueConstraint("name", "brand", name="uq_food_name_brand"),
        CheckConstraint("minimum_quantity >= 0", name="ck_food_minimum_quantity_non_negative"),
        CheckConstraint(
            "expiry_days IS NULL OR expiry_days >= 0",
            name="ck_food_expiry_days_non_negative",
        ),
        CheckConstraint("price IS NULL OR price >= 0", name="ck_food_price_non_negative"),
    )


class FoodBarcode(Base):
    __tablename__ = "food_barcodes"

    id = Column(Integer, primary_key=True)
    food_id = Column(Integer, ForeignKey("foods.id", ondelete="CASCADE"), nullable=False, index=True)
    barcode = Column(String(128), nullable=False, unique=True)
    food = relationship("Food", back_populates="barcode_entries")


class FoodConversion(TimestampMixin, Base):
    __tablename__ = "food_conversions"

    id = Column(Integer, primary_key=True, index=True)
    food_id = Column(
        Integer,
        ForeignKey("foods.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    quantity = Column(Float, nullable=False)
    unit = Column(String(32), nullable=False)
    target_unit = Column(String(32), nullable=True)

    food = relationship("Food", back_populates="conversions")

    __table_args__ = (
        UniqueConstraint("food_id", "unit", name="uq_food_conversion_food_unit"),
        CheckConstraint("quantity > 0", name="ck_food_conversion_quantity_positive"),
    )


class ProductGroup(TimestampMixin, Base):
    __tablename__ = "product_groups"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False, unique=True, index=True)
    priority = Column(Integer, nullable=False, server_default="0")
    default_expiry_days = Column(Integer, nullable=True)
    default_storage_location = Column(String(120), nullable=True, index=True)

    foods = relationship("Food", back_populates="product_group")
    inventory_items = relationship("InventoryItem", back_populates="product_group")

    __table_args__ = (
        CheckConstraint("priority >= 0", name="ck_product_group_priority_non_negative"),
        CheckConstraint(
            "default_expiry_days IS NULL OR default_expiry_days >= 0",
            name="ck_product_group_default_expiry_days_non_negative",
        ),
    )


class ProductUnit(TimestampMixin, Base):
    __tablename__ = "product_units"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(32), nullable=False, unique=True, index=True)
    default_conversion_quantity = Column(Float, nullable=True)
    default_conversion_unit = Column(String(8), nullable=True)

    foods = relationship("Food", back_populates="product_unit")
    inventory_items = relationship("InventoryItem", back_populates="product_unit")

    __table_args__ = (
        CheckConstraint(
            "(default_conversion_quantity IS NULL AND default_conversion_unit IS NULL) OR "
            "(default_conversion_quantity IS NOT NULL AND default_conversion_quantity > 0 "
            "AND default_conversion_unit IS NOT NULL "
            "AND default_conversion_unit IN ('g', 'kg', 'mg', 'ml', 'l', 'oz', 'lb'))",
            name="ck_product_unit_default_conversion",
        ),
    )


class StorageLocation(TimestampMixin, Base):
    __tablename__ = "storage_locations"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False, unique=True, index=True)


class InventoryItem(TimestampMixin, Base):
    __tablename__ = "inventory_items"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False, index=True)
    emoji = Column(String(32), default="📦", nullable=False)
    brand = Column(String(160), nullable=True)
    category = Column(String(120), nullable=True, index=True)
    quantity = Column(Float, default=0.0, nullable=False)
    unit = Column(String(32), default="pcs", nullable=False)
    minimum_quantity = Column(Float, default=0.0, nullable=False)
    storage_location = Column(String(120), nullable=True, index=True)
    expiry_days = Column(Integer, nullable=True)
    purchase_date = Column(Date, default=date.today, nullable=False, index=True)
    price = Column(Float, nullable=True)
    barcode = Column(String(128), nullable=True, index=True)
    image_path = Column(Text, nullable=True)
    notes = Column(Text, nullable=True)
    serving_size = Column(Float, default=100.0, nullable=False)
    serving_unit = Column(String(32), default="g", nullable=False)
    calories_per_100g = Column(Float, default=0.0, nullable=False)
    protein_per_100g = Column(Float, default=0.0, nullable=False)
    carbs_per_100g = Column(Float, default=0.0, nullable=False)
    fat_per_100g = Column(Float, default=0.0, nullable=False)
    food_id = Column(Integer, ForeignKey("foods.id", ondelete="SET NULL"), nullable=True, index=True)
    product_group_id = Column(
        Integer,
        ForeignKey("product_groups.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    product_unit_id = Column(
        Integer,
        ForeignKey("product_units.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    food = relationship("Food", back_populates="inventory_items")
    product_group = relationship("ProductGroup", back_populates="inventory_items")
    product_unit = relationship("ProductUnit", back_populates="inventory_items")
    shopping_items = relationship("ShoppingListItem", back_populates="inventory_item")

    @property
    def expiry_date(self):
        if self.purchase_date is None or self.expiry_days is None:
            return None
        return self.purchase_date + timedelta(days=self.expiry_days)

    __table_args__ = (
        CheckConstraint("quantity >= 0", name="ck_inventory_quantity_non_negative"),
        CheckConstraint("minimum_quantity >= 0", name="ck_inventory_minimum_quantity_non_negative"),
        CheckConstraint(
            "expiry_days IS NULL OR expiry_days >= 0",
            name="ck_inventory_expiry_days_non_negative",
        ),
        CheckConstraint("price IS NULL OR price >= 0", name="ck_inventory_price_non_negative"),
        CheckConstraint("serving_size > 0", name="ck_inventory_serving_size_positive"),
        CheckConstraint("calories_per_100g >= 0", name="ck_inventory_calories_non_negative"),
        CheckConstraint("protein_per_100g >= 0", name="ck_inventory_protein_non_negative"),
        CheckConstraint("carbs_per_100g >= 0", name="ck_inventory_carbs_non_negative"),
        CheckConstraint("fat_per_100g >= 0", name="ck_inventory_fat_non_negative"),
    )


class Recipe(TimestampMixin, Base):
    __tablename__ = "recipes"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False, index=True)
    is_archived = Column(Boolean, default=False, nullable=False, index=True)
    emoji = Column(String(32), default="🍲", nullable=False)
    description = Column(Text, nullable=True)
    instructions = Column(Text, nullable=True)
    tags = Column(JSON, default=list, nullable=False)
    spices = Column(JSON, default=list, server_default="[]", nullable=False)
    image_path = Column(Text, nullable=True)
    servings = Column(Float, default=1.0, nullable=False)
    prep_time_minutes = Column(Integer, nullable=True)
    cook_time_minutes = Column(Integer, nullable=True)
    prepared_food_id = Column(
        Integer,
        ForeignKey("foods.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    created_by_user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    created_by = relationship("User", back_populates="recipes")
    prepared_food = relationship("Food", foreign_keys=[prepared_food_id])
    ingredients = relationship(
        "RecipeIngredient",
        back_populates="recipe",
        cascade="all, delete-orphan",
        order_by="RecipeIngredient.id",
    )
    meal_logs = relationship("MealLog", back_populates="recipe")


class RecipeIngredient(TimestampMixin, Base):
    __tablename__ = "recipe_ingredients"

    id = Column(Integer, primary_key=True, index=True)
    recipe_id = Column(
        Integer,
        ForeignKey("recipes.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    food_id = Column(
        Integer,
        ForeignKey("foods.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    quantity = Column(Float, nullable=False)
    unit = Column(String(32), default="g", nullable=False)
    notes = Column(Text, nullable=True)

    recipe = relationship("Recipe", back_populates="ingredients")
    food = relationship("Food", back_populates="recipe_ingredients")


class MealLog(TimestampMixin, Base):
    __tablename__ = "meal_logs"

    id = Column(Integer, primary_key=True, index=True)
    eaten_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False, index=True)
    meal_type = Column(String(64), nullable=True, index=True)
    quantity = Column(Float, default=1.0, nullable=False)
    unit = Column(String(32), default="serving", nullable=False)
    notes = Column(Text, nullable=True)
    quick_add_name = Column(String(200), nullable=True, index=True)
    quick_calories = Column(Float, nullable=True)
    quick_protein = Column(Float, nullable=True)
    quick_fat = Column(Float, nullable=True)
    quick_carbs = Column(Float, nullable=True)
    meal_source = Column(String(32), default="manual", nullable=False, index=True)
    planned_inventory_deduction = Column(Boolean, default=False, nullable=False)
    inventory_deducted_at = Column(DateTime(timezone=True), nullable=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    food_id = Column(Integer, ForeignKey("foods.id", ondelete="RESTRICT"), nullable=True, index=True)
    recipe_id = Column(Integer, ForeignKey("recipes.id", ondelete="RESTRICT"), nullable=True, index=True)

    user = relationship("User", back_populates="meal_logs")
    food = relationship("Food", back_populates="meal_logs")
    recipe = relationship("Recipe", back_populates="meal_logs")
    inventory_booking = relationship(
        "MealInventoryBooking", back_populates="meal_log", uselist=False,
        cascade="all, delete-orphan",
    )

    __table_args__ = (
        CheckConstraint(
            "("
            "food_id IS NOT NULL AND recipe_id IS NULL AND quick_add_name IS NULL"
            ") OR ("
            "food_id IS NULL AND recipe_id IS NOT NULL AND quick_add_name IS NULL"
            ") OR ("
            "food_id IS NULL AND recipe_id IS NULL AND quick_add_name IS NOT NULL"
            ")",
            name="ck_meal_logs_exactly_one_source",
        ),
        CheckConstraint(
            "quick_calories IS NULL OR quick_calories >= 0",
            name="ck_meal_logs_quick_calories_non_negative",
        ),
        CheckConstraint(
            "quick_protein IS NULL OR quick_protein >= 0",
            name="ck_meal_logs_quick_protein_non_negative",
        ),
        CheckConstraint(
            "quick_fat IS NULL OR quick_fat >= 0",
            name="ck_meal_logs_quick_fat_non_negative",
        ),
        CheckConstraint(
            "quick_carbs IS NULL OR quick_carbs >= 0",
            name="ck_meal_logs_quick_carbs_non_negative",
        ),
    )


class WeightEntry(TimestampMixin, Base):
    __tablename__ = "weight_entries"

    id = Column(Integer, primary_key=True, index=True)
    measured_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False, index=True)
    weight_kg = Column(Float, nullable=False)
    notes = Column(Text, nullable=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)

    user = relationship("User", back_populates="weight_entries")

    __table_args__ = (
        CheckConstraint("weight_kg > 0", name="ck_weight_entries_weight_positive"),
    )


class WeightTrendEntry(Base):
    __tablename__ = "weight_trend_entries"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    day = Column(Date, nullable=False)
    weight_kg = Column(Float, nullable=False)

    __table_args__ = (
        UniqueConstraint("user_id", "day", name="uq_weight_trend_user_day"),
        CheckConstraint("weight_kg > 0", name="ck_weight_trend_positive"),
    )


class TrainingPlan(TimestampMixin, Base):
    __tablename__ = "training_plans"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False, index=True)
    notes = Column(Text, nullable=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)

    user = relationship("User", back_populates="training_plans")
    calendar_events = relationship("CalendarEvent", back_populates="training_plan")
    exercises = relationship(
        "TrainingExercise",
        back_populates="plan",
        cascade="all, delete-orphan",
        order_by="TrainingExercise.position, TrainingExercise.id",
    )
    sessions = relationship(
        "TrainingSession",
        back_populates="plan",
        cascade="all, delete-orphan",
        order_by="TrainingSession.trained_at.desc(), TrainingSession.id.desc()",
    )


class TrainingExerciseDefinition(TimestampMixin, Base):
    __tablename__ = "training_exercise_definitions"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False, index=True)
    notes = Column(Text, nullable=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)

    user = relationship("User", back_populates="training_exercise_definitions")


class TrainingExercise(TimestampMixin, Base):
    __tablename__ = "training_exercises"

    id = Column(Integer, primary_key=True, index=True)
    plan_id = Column(
        Integer,
        ForeignKey("training_plans.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name = Column(String(200), nullable=False, index=True)
    notes = Column(Text, nullable=True)
    position = Column(Integer, default=0, nullable=False, index=True)
    default_set_count = Column(Integer, default=3, server_default="3", nullable=False)
    exercise_definition_id = Column(
        Integer, ForeignKey("training_exercise_definitions.id", ondelete="RESTRICT"), nullable=True, index=True
    )
    archived = Column(Boolean, default=False, server_default="0", nullable=False)

    plan = relationship("TrainingPlan", back_populates="exercises")
    exercise_definition = relationship("TrainingExerciseDefinition")
    sets = relationship(
        "TrainingSessionSet",
        back_populates="exercise",
        cascade="all, delete-orphan",
    )

    __table_args__ = (
        CheckConstraint("position >= 0", name="ck_training_exercise_position_non_negative"),
        CheckConstraint(
            "typeof(default_set_count) = 'integer' AND default_set_count BETWEEN 1 AND 100",
            name="ck_training_exercise_default_set_count",
        ),
    )

    @property
    def resolved_name(self):
        return self.exercise_definition.name if self.exercise_definition else self.name


class TrainingSession(TimestampMixin, Base):
    __tablename__ = "training_sessions"

    id = Column(Integer, primary_key=True, index=True)
    trained_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False, index=True)
    notes = Column(Text, nullable=True)
    calendar_event_id = Column(Integer, ForeignKey("calendar_events.id", ondelete="SET NULL"), nullable=True, index=True)
    calendar_occurrence_start_at = Column(DateTime(timezone=True), nullable=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    plan_id = Column(
        Integer,
        ForeignKey("training_plans.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    user = relationship("User", back_populates="training_sessions")
    plan = relationship("TrainingPlan", back_populates="sessions")
    calendar_event = relationship("CalendarEvent", back_populates="training_sessions")
    sets = relationship(
        "TrainingSessionSet",
        back_populates="session",
        cascade="all, delete-orphan",
        order_by="TrainingSessionSet.set_index, TrainingSessionSet.id",
    )

    __table_args__ = (UniqueConstraint("calendar_event_id", "calendar_occurrence_start_at", name="uq_training_calendar_occurrence"),)


class TrainingSessionSet(TimestampMixin, Base):
    __tablename__ = "training_session_sets"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(
        Integer,
        ForeignKey("training_sessions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    exercise_id = Column(
        Integer,
        ForeignKey("training_exercises.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    alternative_exercise_definition_id = Column(
        Integer, ForeignKey("training_exercise_definitions.id", ondelete="RESTRICT"), nullable=True, index=True
    )
    alternative_exercise_name = Column(String(200), nullable=True)
    set_index = Column(Integer, default=1, nullable=False, index=True)
    weight_kg = Column(Float, default=0.0, nullable=False)
    reps = Column(Integer, default=1, nullable=False)
    notes = Column(Text, nullable=True)

    session = relationship("TrainingSession", back_populates="sets")
    exercise = relationship("TrainingExercise", back_populates="sets")
    alternative_exercise_definition = relationship("TrainingExerciseDefinition")

    __table_args__ = (
        CheckConstraint("set_index >= 1", name="ck_training_set_index_positive"),
        CheckConstraint("weight_kg >= 0", name="ck_training_set_weight_non_negative"),
        CheckConstraint("reps >= 1", name="ck_training_set_reps_positive"),
    )


class ShoppingListItem(TimestampMixin, Base):
    __tablename__ = "shopping_list_items"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False, index=True)
    food_id = Column(Integer, ForeignKey("foods.id", ondelete="SET NULL"), nullable=True, index=True)
    inventory_item_id = Column(
        Integer,
        ForeignKey("inventory_items.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    quantity = Column(Float, default=1.0, nullable=False)
    unit = Column(String(32), default="pcs", nullable=False)
    store = Column(String(120), nullable=True, index=True)
    is_checked = Column(Boolean, default=False, nullable=False, index=True)
    priority = Column(Integer, default=0, nullable=False, index=True)
    notes = Column(Text, nullable=True)

    food = relationship("Food", back_populates="shopping_items")
    inventory_item = relationship("InventoryItem", back_populates="shopping_items")

    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_shopping_quantity_positive"),
        CheckConstraint("priority >= 0", name="ck_shopping_priority_non_negative"),
    )


class MealInventoryBooking(TimestampMixin, Base):
    __tablename__ = "meal_inventory_bookings"

    id = Column(Integer, primary_key=True)
    meal_log_id = Column(Integer, ForeignKey("meal_logs.id", ondelete="CASCADE"), nullable=False, unique=True)
    booking_key = Column(String(64), unique=True, nullable=True)
    request_hash = Column(String(64), nullable=True)
    deductions = Column(JSON, nullable=False)
    meal_log = relationship("MealLog", back_populates="inventory_booking")


class ReceiptBooking(TimestampMixin, Base):
    __tablename__ = "receipt_bookings"

    id = Column(Integer, primary_key=True)
    receipt_id = Column(String(64), unique=True, nullable=False)
