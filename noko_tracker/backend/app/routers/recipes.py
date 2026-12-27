import math
from dataclasses import dataclass
from fractions import Fraction

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import and_, func, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import crud, models, schemas
from ..database import get_db
from ..security import current_principal
from ..services import nutrition_service, stock_booking_service as stock
from ..services.inventory_stock import add_or_merge_inventory


router = APIRouter(prefix="/recipes", tags=["recipes"])


def get_recipe_or_404(db: Session, recipe_id: int) -> models.Recipe:
    recipe = crud.get(db, models.Recipe, recipe_id)
    if recipe is None:
        raise HTTPException(status_code=404, detail="Recipe not found")
    return recipe


def get_ingredient_or_404(db: Session, ingredient_id: int) -> models.RecipeIngredient:
    ingredient = crud.get(db, models.RecipeIngredient, ingredient_id)
    if ingredient is None:
        raise HTTPException(status_code=404, detail="Recipe ingredient not found")
    return ingredient


def ensure_user_exists(db: Session, user_id: int | None) -> None:
    if user_id is not None and crud.get(db, models.User, user_id) is None:
        raise HTTPException(status_code=404, detail="User not found")


def ensure_food_exists(db: Session, food_id: int | None) -> None:
    if food_id is not None and crud.get(db, models.Food, food_id) is None:
        raise HTTPException(status_code=404, detail="Food not found")


def ensure_ingredients_are_valid(
    db: Session,
    ingredients: list[schemas.RecipeIngredientCreateForRecipe] | None,
) -> None:
    if ingredients is None:
        return
    for ingredient in ingredients:
        ensure_food_exists(db, ingredient.food_id)


def normalized_unit(value: str) -> str:
    return value.strip().lower()


def normalized_quantity(value: float) -> float:
    return schemas.normalize_fractional_number(value)


def format_quantity(value: float) -> str:
    normalized = normalized_quantity(value)
    fraction = Fraction(normalized).limit_denominator(12)
    if abs(float(fraction) - normalized) <= 0.000001:
        if fraction.denominator == 1:
            return str(fraction.numerator)
        if abs(fraction.numerator) > fraction.denominator:
            whole = fraction.numerator // fraction.denominator
            remainder = abs(fraction.numerator % fraction.denominator)
            return f"{whole} {remainder}/{fraction.denominator}"
        return f"{fraction.numerator}/{fraction.denominator}"
    return str(normalized)


def quantity_in_unit(food: models.Food, grams: float, unit: str) -> float:
    return normalized_quantity(
        nutrition_service.food_quantity_from_grams(food, grams, unit)
    )


def amount_in_grams(food: models.Food, quantity: float, unit: str) -> float:
    return normalized_quantity(
        nutrition_service.food_amount_in_grams(food, quantity, unit)
    )


def shopping_unit_for_food(food: models.Food, fallback_unit: str) -> str:
    product_unit = food.product_unit.name if food.product_unit is not None else None
    return product_unit or fallback_unit


def shopping_quantity_for_ingredient(
    food: models.Food,
    grams: float,
    unit: str,
) -> float:
    quantity = quantity_in_unit(food, grams, unit)
    if quantity <= 0:
        return 1.0
    return float(max(1, math.ceil(quantity - 0.000001)))


def matching_inventory_items(
    db: Session,
    food_id: int,
) -> list[models.InventoryItem]:
    return (
        db.query(models.InventoryItem)
        .filter(models.InventoryItem.food_id == food_id)
        .all()
    )


def open_shopping_item_for_ingredient(
    db: Session,
    food: models.Food,
    unit: str,
    inventory_items: list[models.InventoryItem],
) -> models.ShoppingListItem | None:
    item = models.ShoppingListItem
    unlinked_matches = [
        and_(item.inventory_item_id.is_(None), func.lower(item.name) == food.name.lower()),
    ]
    inventory_item_ids = [item.id for item in inventory_items]
    if inventory_item_ids:
        unlinked_matches.append(item.inventory_item_id.in_(inventory_item_ids))

    matches = (
        db.query(item)
        .filter(item.is_checked.is_(False), func.lower(item.unit) == normalized_unit(unit))
        .filter(or_(item.food_id == food.id, and_(item.food_id.is_(None), or_(*unlinked_matches))))
        .order_by(item.food_id.is_(None), item.inventory_item_id.is_(None), item.id)
    )
    # A line linked by an earlier ingredient may still appear unlinked in SQL.
    return next((match for match in matches if match.food_id in (None, food.id)), None)


def merge_recipe_quantity_into_shopping_item(
    shopping_item: models.ShoppingListItem,
    quantity: float,
    note: str,
) -> models.ShoppingListItem:
    shopping_item.quantity = normalized_quantity(
        normalized_quantity(shopping_item.quantity) + normalized_quantity(quantity)
    )
    shopping_item.priority = max(shopping_item.priority, 1)
    if not shopping_item.notes:
        shopping_item.notes = note
    elif note not in shopping_item.notes:
        shopping_item.notes = f"{shopping_item.notes}; {note}"
    return shopping_item


def fill_recipe_shopping_item_references(
    shopping_item: models.ShoppingListItem,
    food: models.Food,
    inventory_items: list[models.InventoryItem],
) -> models.ShoppingListItem:
    if shopping_item.food_id is None:
        shopping_item.food_id = food.id
    if shopping_item.inventory_item_id is None and inventory_items:
        shopping_item.inventory_item_id = inventory_items[0].id
    return shopping_item


def recipe_ingredient_requirements(recipe: models.Recipe) -> list[dict]:
    return stock.aggregate_requirements([
        {"food": ingredient.food, "quantity": ingredient.quantity, "unit": ingredient.unit}
        for ingredient in recipe.ingredients
    ])


@dataclass
class RecipeRequirement:
    food: models.Food
    unit: str
    grams: float
    prepared: bool


def inventory_amount_in_grams(items: list[models.InventoryItem]) -> float:
    return normalized_quantity(sum(amount_in_grams(item, item.quantity, item.unit) for item in items))


def source_recipe_for_food(db: Session, food_id: int) -> models.Recipe | None:
    return (
        db.query(models.Recipe)
        .filter(models.Recipe.prepared_food_id == food_id)
        .order_by(models.Recipe.is_archived, models.Recipe.id)
        .first()
    )


def plan_recipe_requirements(
    db: Session,
    recipe: models.Recipe,
    *,
    credit_prepared_stock: bool = True,
) -> tuple[list[RecipeRequirement], bool]:
    totals: dict[int, RecipeRequirement] = {}
    source_recipes: dict[int, models.Recipe | None] = {}
    remaining_prepared_stock: dict[int, float] = {}
    requires_subrecipe_preparation = False
    pending = [(recipe, 1.0, (recipe.id,))]

    while pending:
        current_recipe, scale, ancestors = pending.pop()
        for requirement in recipe_ingredient_requirements(current_recipe):
            food = requirement["food"]
            unit = requirement["unit"]
            grams = amount_in_grams(food, requirement["quantity"], unit) * scale
            if not math.isfinite(grams):
                raise HTTPException(422, "Die benötigte Zutatenmenge ist zu groß.")

            if food.id not in source_recipes:
                source_recipes[food.id] = source_recipe_for_food(db, food.id)
            subrecipe = source_recipes[food.id]
            if subrecipe is not None:
                used_grams = 0.0
                if credit_prepared_stock:
                    if food.id not in remaining_prepared_stock:
                        remaining_prepared_stock[food.id] = inventory_amount_in_grams(matching_inventory_items(db, food.id))
                    available_grams = remaining_prepared_stock[food.id]
                    used_grams = min(available_grams, grams)
                    remaining_prepared_stock[food.id] = available_grams - used_grams
                missing_grams = grams - used_grams
                if missing_grams > stock.EPSILON:
                    if subrecipe.id in ancestors:
                        raise HTTPException(422, f"Rezept-Zyklus erkannt: „{subrecipe.name}“ wird über sich selbst benötigt.")
                    if not subrecipe.ingredients:
                        raise HTTPException(422, f"Für „{subrecipe.name}“ sind keine Zutaten hinterlegt.")
                    batch_grams = nutrition_service.food_amount_in_grams(food, subrecipe.servings, "Portion")
                    if not math.isfinite(batch_grams) or batch_grams <= 0:
                        raise HTTPException(422, f"Die Portionsmenge von „{subrecipe.name}“ ist ungültig.")
                    requires_subrecipe_preparation = True
                    pending.append((subrecipe, missing_grams / batch_grams, (*ancestors, subrecipe.id)))
                grams = used_grams

            if grams > 0:
                total = totals.setdefault(food.id, RecipeRequirement(food, unit, 0.0, prepared=subrecipe is not None))
                total.grams += grams
                if not math.isfinite(total.grams):
                    raise HTTPException(422, "Die benötigte Zutatenmenge ist zu groß.")

    return list(totals.values()), requires_subrecipe_preparation


def recipe_ingredient_amount(food: models.Food, quantity: float, unit: str) -> float:
    return nutrition_service.food_amount_in_grams(food, quantity, unit)


def recipe_weight(recipe: models.Recipe) -> float:
    return normalized_quantity(
        sum(
            recipe_ingredient_amount(
                ingredient.food,
                ingredient.quantity,
                ingredient.unit,
            )
            for ingredient in recipe.ingredients
        )
    )


def recipe_prepared_food(
    db: Session,
    recipe: models.Recipe,
    product_unit: models.ProductUnit,
) -> models.Food:
    food = recipe.prepared_food
    if food is None and recipe.prepared_food_id is not None:
        food = crud.get(db, models.Food, recipe.prepared_food_id)
    if food is None:
        food = crud.get_food_by_name_brand(db, recipe.name, "Zubereitet")
    total_nutrition = nutrition_service.calculate_recipe_nutrition(recipe)
    servings = normalized_quantity(recipe.servings) or 1.0
    total_weight = recipe_weight(recipe)
    serving_size = normalized_quantity(total_weight / servings) if total_weight > 0 else 100.0

    if total_weight > 0:
        factor = 100.0 / total_weight
        calories_per_100g = round(total_nutrition["calories"] * factor, 2)
        protein_per_100g = round(total_nutrition["protein"] * factor, 2)
        fat_per_100g = round(total_nutrition["fat"] * factor, 2)
        carbs_per_100g = round(total_nutrition["carbs"] * factor, 2)
    else:
        per_serving = nutrition_service.calculate_recipe_nutrition_per_serving(recipe)
        calories_per_100g = per_serving["calories"]
        protein_per_100g = per_serving["protein"]
        fat_per_100g = per_serving["fat"]
        carbs_per_100g = per_serving["carbs"]

    if food is None:
        food = models.Food(name=recipe.name, brand="Zubereitet")
        db.add(food)

    food.name = recipe.name
    food.emoji = recipe.emoji
    food.is_archived = recipe.is_archived
    food.brand = "Zubereitet"
    food.category = "Gericht"
    food.product_unit_id = product_unit.id
    food.serving_size = serving_size
    food.serving_unit = "g"
    food.calories_per_100g = calories_per_100g
    food.protein_per_100g = protein_per_100g
    food.fat_per_100g = fat_per_100g
    food.carbs_per_100g = carbs_per_100g
    db.flush()
    recipe.prepared_food_id = food.id
    recipe.prepared_food = food
    db.add(recipe)
    db.flush()
    return food


def apply_prepared_inventory_values(
    inventory_item: models.InventoryItem,
    recipe: models.Recipe,
    food: models.Food,
    product_unit: models.ProductUnit,
    request: schemas.RecipePrepareRequest,
) -> models.InventoryItem:
    inventory_item.name = food.name
    inventory_item.emoji = food.emoji
    inventory_item.brand = food.brand
    inventory_item.category = food.category
    inventory_item.unit = product_unit.name
    inventory_item.minimum_quantity = 0.0
    inventory_item.storage_location = (
        request.storage_location
        or inventory_item.storage_location
        or food.storage_location
    )
    inventory_item.expiry_days = None
    inventory_item.price = None
    inventory_item.barcode = None
    inventory_item.image_path = recipe.image_path
    inventory_item.notes = f"Zubereitet aus Rezept: {recipe.name}"
    inventory_item.food_id = food.id
    inventory_item.product_group_id = food.product_group_id
    inventory_item.product_unit_id = product_unit.id
    inventory_item.serving_size = food.serving_size
    inventory_item.serving_unit = food.serving_unit
    inventory_item.calories_per_100g = food.calories_per_100g
    inventory_item.protein_per_100g = food.protein_per_100g
    inventory_item.carbs_per_100g = food.carbs_per_100g
    inventory_item.fat_per_100g = food.fat_per_100g
    return inventory_item


def sync_recipe_as_food(db: Session, recipe: models.Recipe) -> models.Food:
    product_unit = crud.get_or_create_product_unit(db, "Portion")
    food = recipe_prepared_food(db, recipe, product_unit)
    db.commit()
    db.refresh(recipe)
    db.refresh(food)
    return food


def inventory_items_by_expiry(items: list[models.InventoryItem]) -> list[models.InventoryItem]:
    return sorted(
        items,
        key=lambda item: (
            item.expiry_date is None,
            item.expiry_date or item.purchase_date,
            item.id,
        ),
    )


@router.post("", response_model=schemas.RecipeRead, status_code=status.HTTP_201_CREATED)
def create_recipe(recipe_in: schemas.RecipeCreate, db: Session = Depends(get_db)):
    ensure_user_exists(db, recipe_in.created_by_user_id)
    ensure_ingredients_are_valid(db, recipe_in.ingredients)
    try:
        recipe = crud.create_recipe(db, recipe_in)
        sync_recipe_as_food(db, recipe)
        return recipe
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="Recipe could not be created") from exc


@router.get("", response_model=list[schemas.RecipeRead])
def list_recipes(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    include_archived: bool = Query(False),
    db: Session = Depends(get_db),
):
    query = db.query(models.Recipe)
    if not include_archived:
        query = query.filter(models.Recipe.is_archived.is_(False))
    return query.order_by(models.Recipe.id).offset(skip).limit(limit).all()


@router.get("/{recipe_id}", response_model=schemas.RecipeRead)
def read_recipe(recipe_id: int, db: Session = Depends(get_db)):
    return get_recipe_or_404(db, recipe_id)


@router.post("/{recipe_id}/duplicate", response_model=schemas.RecipeRead, status_code=status.HTTP_201_CREATED)
def duplicate_recipe(recipe_id: int, db: Session = Depends(get_db)):
    source = get_recipe_or_404(db, recipe_id)
    # A distinct name also keeps the prepared product independent from the
    # source and from products left behind by archived/deleted recipes.
    names = {name.casefold() for name, in db.query(models.Recipe.name)}
    names.update(name.casefold() for name, in db.query(models.Food.name).filter(
        func.lower(models.Food.brand) == "zubereitet"
    ))
    number = 1
    while True:
        suffix = " (Kopie)" if number == 1 else f" (Kopie {number})"
        name = source.name[:200 - len(suffix)] + suffix
        if name.casefold() not in names:
            break
        number += 1
    principal = current_principal.get()
    author_id = principal.user_id if principal and principal.user_id is not None else source.created_by_user_id
    duplicate = models.Recipe(
        name=name, emoji=source.emoji, description=source.description,
        instructions=source.instructions, tags=list(source.tags),
        spices=list(source.spices or []), image_path=source.image_path,
        servings=source.servings, prep_time_minutes=source.prep_time_minutes,
        cook_time_minutes=source.cook_time_minutes, created_by_user_id=author_id,
        is_archived=False,
        ingredients=[models.RecipeIngredient(
            food_id=ingredient.food_id, quantity=ingredient.quantity,
            unit=ingredient.unit, notes=ingredient.notes,
        ) for ingredient in source.ingredients],
    )
    try:
        db.add(duplicate)
        db.flush()
        unit = crud.get_or_create_product_unit(db, "Portion")
        recipe_prepared_food(db, duplicate, unit)
        db.commit()
        db.refresh(duplicate)
        return duplicate
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "Rezept konnte nicht dupliziert werden.") from exc
    except Exception:
        db.rollback()
        raise


@router.patch("/{recipe_id}", response_model=schemas.RecipeRead)
def update_recipe(
    recipe_id: int,
    recipe_in: schemas.RecipeUpdate,
    db: Session = Depends(get_db),
):
    recipe = get_recipe_or_404(db, recipe_id)
    ensure_user_exists(db, recipe_in.created_by_user_id)
    ensure_ingredients_are_valid(db, recipe_in.ingredients)
    try:
        updated_recipe = crud.update_recipe(db, recipe, recipe_in)
        sync_recipe_as_food(db, updated_recipe)
        return updated_recipe
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="Recipe could not be updated") from exc


@router.post(
    "/{recipe_id}/sync-shopping-list",
    response_model=schemas.RecipeShoppingListSyncRead,
)
def sync_missing_recipe_ingredients_to_shopping_list(
    recipe_id: int,
    db: Session = Depends(get_db),
    sync_in: schemas.RecipeShoppingListSyncRequest | None = None,
):
    recipe = get_recipe_or_404(db, recipe_id)
    mode = sync_in.mode if sync_in is not None else "missing"
    planned, requires_subrecipe_preparation = plan_recipe_requirements(db, recipe)
    missing_requirements = [row for row in planned if not row.prepared]
    requirements = (
        plan_recipe_requirements(db, recipe, credit_prepared_stock=False)[0]
        if mode == "all" else missing_requirements
    )
    remaining_requirements = {requirement.food.id: requirement.grams for requirement in missing_requirements}
    note = f"Zutat fuer Gericht: {recipe.name}" if mode == "all" else f"Fehlt fuer Gericht: {recipe.name}"
    synced_ingredients = []
    missing_ingredients = []
    changed_items: list[models.ShoppingListItem] = []

    for requirement in requirements:
        food = requirement.food
        unit = requirement.unit
        inventory_items = matching_inventory_items(db, food.id)
        available_grams = inventory_amount_in_grams(inventory_items)
        remaining_grams = remaining_requirements.get(food.id, 0.0)
        missing_grams = max(0.0, normalized_quantity(remaining_grams - available_grams))
        shopping_grams = requirement.grams if mode == "all" else missing_grams
        if shopping_grams <= 0.000001:
            continue
        shopping_unit = shopping_unit_for_food(food, unit)
        shopping_quantity = shopping_quantity_for_ingredient(food, shopping_grams, shopping_unit)

        shopping_item = open_shopping_item_for_ingredient(
            db,
            food,
            shopping_unit,
            inventory_items,
        )
        if shopping_item is None:
            shopping_item = models.ShoppingListItem(
                name=food.name,
                food_id=food.id,
                inventory_item_id=inventory_items[0].id if inventory_items else None,
                quantity=shopping_quantity,
                unit=shopping_unit,
                is_checked=False,
                priority=1,
                notes=note,
            )
            action = "created"
        else:
            fill_recipe_shopping_item_references(
                shopping_item,
                food,
                inventory_items,
            )
            merge_recipe_quantity_into_shopping_item(shopping_item, shopping_quantity, note)
            action = "updated"
        db.add(shopping_item)
        changed_items.append(shopping_item)

        entry = {
            "food_id": food.id,
            "name": food.name,
            "required_quantity": quantity_in_unit(food, requirement.grams, unit),
            "available_quantity": quantity_in_unit(food, available_grams, unit),
            "missing_quantity": quantity_in_unit(food, missing_grams, unit),
            "unit": unit,
            "action": action,
            "shopping_item": shopping_item,
        }
        synced_ingredients.append(entry)
        if missing_grams > 0.000001:
            missing_ingredients.append({
                **entry,
                "required_quantity": quantity_in_unit(food, remaining_grams, unit),
            })

    try:
        if changed_items:
            db.commit()
            for item in changed_items:
                db.refresh(item)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Shopping list items could not be generated",
        ) from exc

    return {
        "recipe_id": recipe.id,
        "recipe_name": recipe.name,
        "mode": mode,
        "requires_subrecipe_preparation": requires_subrecipe_preparation,
        "missing": missing_ingredients,
        "items": synced_ingredients,
    }


@router.get("/{recipe_id}/prepare-options", response_model=schemas.RecipePrepareOptions)
def recipe_prepare_options(recipe_id: int, db: Session = Depends(get_db)):
    recipe = get_recipe_or_404(db, recipe_id)
    food_ids = dict.fromkeys(ingredient.food_id for ingredient in recipe.ingredients)
    subrecipes = []
    for food_id in food_ids:
        subrecipe = source_recipe_for_food(db, food_id)
        if subrecipe is not None:
            subrecipes.append({"recipe_id": subrecipe.id, "recipe_name": subrecipe.name})
    return {"subrecipes": subrecipes}


@router.post(
    "/{recipe_id}/prepare",
    response_model=schemas.RecipePrepareResult,
    status_code=status.HTTP_201_CREATED,
)
def prepare_recipe_from_inventory(
    recipe_id: int,
    prepare_in: schemas.RecipePrepareRequest | None = None,
    db: Session = Depends(get_db),
):
    recipe = get_recipe_or_404(db, recipe_id)
    request = prepare_in or schemas.RecipePrepareRequest()
    if not recipe.ingredients:
        raise HTTPException(
            status_code=422,
            detail="Gericht kann ohne Zutaten nicht zubereitet werden",
        )

    try:
        if request.prepare_subrecipes:
            planned, _ = plan_recipe_requirements(db, recipe)
            # Missing portions go straight into the parent dish. Deduct their raw
            # ingredients and any existing prepared portions in one transaction.
            requirements = [
                {"food": row.food, "quantity": quantity_in_unit(row.food, row.grams, row.unit), "unit": row.unit}
                for row in planned
            ]
        else:
            requirements = recipe_ingredient_requirements(recipe)
        consumed, _deductions = stock.deduct_inventory(db, requirements)

        product_unit = crud.get_or_create_product_unit(db, "Portion")
        food = recipe_prepared_food(db, recipe, product_unit)
        prepared_quantity = normalized_quantity(recipe.servings)
        inventory_item = models.InventoryItem(quantity=0.0, purchase_date=request.purchase_date)

        inventory_item.quantity = normalized_quantity(
            normalized_quantity(inventory_item.quantity) + prepared_quantity
        )
        apply_prepared_inventory_values(
            inventory_item,
            recipe,
            food,
            product_unit,
            request,
        )
        inventory_item, _created = add_or_merge_inventory(db, inventory_item)
        db.commit()
        db.refresh(inventory_item)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Gericht konnte nicht zubereitet gebucht werden",
        ) from exc
    except Exception:
        db.rollback()
        raise

    return {
        "recipe_id": recipe.id,
        "recipe_name": recipe.name,
        "prepared_quantity": prepared_quantity,
        "prepared_unit": product_unit.name,
        "inventory_item": inventory_item,
        "consumed": consumed,
    }


@router.delete("/{recipe_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_recipe(
    recipe_id: int,
    keep_reference: bool = Query(False),
    db: Session = Depends(get_db),
):
    recipe = get_recipe_or_404(db, recipe_id)
    if keep_reference:
        recipe.is_archived = True
        if recipe.prepared_food is not None:
            recipe.prepared_food.is_archived = True
            db.add(recipe.prepared_food)
        db.add(recipe)
        db.commit()
        return Response(status_code=status.HTTP_204_NO_CONTENT)

    try:
        crud.delete(db, recipe)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Recipe is still referenced. Use keep_reference=true to archive it.",
        ) from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{recipe_id}/ingredients",
    response_model=schemas.RecipeIngredientRead,
    status_code=status.HTTP_201_CREATED,
)
def create_recipe_ingredient(
    recipe_id: int,
    ingredient_in: schemas.RecipeIngredientCreateForRecipe,
    db: Session = Depends(get_db),
):
    recipe = get_recipe_or_404(db, recipe_id)
    ensure_food_exists(db, ingredient_in.food_id)
    ingredient = schemas.RecipeIngredientCreate(recipe_id=recipe_id, **ingredient_in.model_dump())
    try:
        created_ingredient = crud.create(db, models.RecipeIngredient, ingredient)
        sync_recipe_as_food(db, recipe)
        db.refresh(created_ingredient)
        return created_ingredient
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="Recipe ingredient could not be created") from exc


@router.get("/{recipe_id}/ingredients", response_model=list[schemas.RecipeIngredientRead])
def list_recipe_ingredients(recipe_id: int, db: Session = Depends(get_db)):
    recipe = get_recipe_or_404(db, recipe_id)
    return recipe.ingredients


@router.get("/ingredients/{ingredient_id}", response_model=schemas.RecipeIngredientRead)
def read_recipe_ingredient(ingredient_id: int, db: Session = Depends(get_db)):
    return get_ingredient_or_404(db, ingredient_id)


@router.patch("/ingredients/{ingredient_id}", response_model=schemas.RecipeIngredientRead)
def update_recipe_ingredient(
    ingredient_id: int,
    ingredient_in: schemas.RecipeIngredientUpdate,
    db: Session = Depends(get_db),
):
    ingredient = get_ingredient_or_404(db, ingredient_id)
    ensure_food_exists(db, ingredient_in.food_id)
    recipe_id = ingredient.recipe_id
    try:
        updated_ingredient = crud.update(db, ingredient, ingredient_in)
        recipe = get_recipe_or_404(db, recipe_id)
        sync_recipe_as_food(db, recipe)
        db.refresh(updated_ingredient)
        return updated_ingredient
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="Recipe ingredient could not be updated") from exc


@router.delete("/ingredients/{ingredient_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_recipe_ingredient(ingredient_id: int, db: Session = Depends(get_db)):
    ingredient = get_ingredient_or_404(db, ingredient_id)
    recipe_id = ingredient.recipe_id
    crud.delete(db, ingredient)
    recipe = get_recipe_or_404(db, recipe_id)
    sync_recipe_as_food(db, recipe)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
