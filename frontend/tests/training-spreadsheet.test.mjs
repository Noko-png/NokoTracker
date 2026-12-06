import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTrainingSpreadsheet } from "../src/trainingSpreadsheet.ts";

function session(id, trained_at, plan_id, sets) {
  return { id, trained_at, plan_id, sets };
}

function set(id, exercise, set_index, weight_kg, reps, notes) {
  return { id, exercise, set_index, weight_kg, reps, notes };
}

test("sessions align by exercise and recorded set number with gaps and real zero volume", () => {
  const dips = { id: 1, name: "Weighted  Dips", position: 0 };
  const dipsOtherPlan = { id: 2, name: " weighted dips ", position: 1 };
  const first = session(8, "2026-10-10T12:00:00", 1, [
    set(2, dips, 3, 27.5, 6),
    set(1, dips, 1, 25, 8, "Pause"),
  ]);
  const second = session(9, "2026-11-20T12:00:00", 2, [set(3, dipsOtherPlan, 2, 30, 4)]);
  const sameDay = session(10, second.trained_at, 1, [set(4, dips, 1, 0, 12)]);
  const input = [sameDay, second, first];
  const { sessions, exercises } = buildTrainingSpreadsheet(input);

  assert.deepEqual(sessions, [first, second, sameDay]);
  assert.deepEqual(input, [sameDay, second, first]);
  assert.equal(exercises.length, 1);
  assert.deepEqual(exercises[0].rows.map(({ setIndex, cells }) => [setIndex, ...cells.map((cell) => cell?.volume ?? null)]), [
    [1, 200, null, 0],
    [2, null, 120, null],
    [3, 165, null, null],
  ]);
  assert.deepEqual(exercises[0].totals, [365, 120, 0]);
  assert.equal(exercises[0].rows[0].cells[0].set.notes, "Pause");
});

test("equal names in the same plan and duplicate set numbers retain distinct entries", () => {
  const first = { id: 1, name: "Dips", position: 0 };
  const second = { id: 2, name: "Dips", position: 1 };
  const later = session(2, "2026-11-08T12:00:00", 1, [
    set(4, second, 1, 30, 8),
  ]);
  const earlier = session(1, "2026-11-03T12:00:00", 1, [
    set(3, second, 1, 25, 8),
    set(2, first, 1, 15, 6),
    set(1, first, 1, 10, 5),
  ]);
  const { exercises } = buildTrainingSpreadsheet([later, earlier]);

  assert.equal(exercises.length, 2);
  assert.notEqual(exercises[0].key, exercises[1].key);
  assert.deepEqual(exercises[0].rows.map(({ setIndex, cells }) => [setIndex, cells[0].set.id, cells[1]]), [
    [1, 1, null],
    [1, 2, null],
  ]);
  assert.deepEqual(exercises.map((exercise) => exercise.totals), [[140, null], [200, 240]]);
});

test("the same catalog exercise aligns across plans and distinct IDs stay separate", () => {
  const first = { id: 1, exercise_definition_id: 7, name: "Rudern", position: 0 };
  const shared = { id: 2, exercise_definition_id: 7, name: "Rudern am Kabel", position: 0 };
  const distinct = { id: 3, exercise_definition_id: 8, name: "Rudern", position: 1 };
  const original = session(1, "2026-11-03T12:00:00", 1, [set(1, first, 1, 50, 5)]);
  const later = session(2, "2026-11-06T12:00:00", 2, [
    set(2, shared, 1, 55, 5),
    set(3, distinct, 1, 25, 4),
  ]);
  const { exercises } = buildTrainingSpreadsheet([original, later]);
  assert.deepEqual(exercises.map(({ totals }) => totals), [[250, 275], [null, 100]]);
});

test("substitution sets have separate rows and totals from planned exercises", () => {
  const bench = { id: 1, name: "Bankdrücken", position: 0 };
  const dumbbells = { id: 2, name: "Kurzhanteldrücken", position: 1 };
  const original = session(1, "2026-11-03T12:00:00", 1, [
    set(1, bench, 1, 50, 5),
    set(2, dumbbells, 1, 22, 8),
  ]);
  const substituted = session(2, "2026-11-06T12:00:00", 1, [
    { ...set(3, bench, 1, 16, 8), alternative_exercise_name: "Kurzhanteldrücken" },
  ]);
  const repeated = session(3, "2026-11-09T12:00:00", 1, [
    { ...set(4, bench, 1, 18, 8), alternative_exercise_name: "kurzhanteldrücken" },
  ]);

  const { exercises } = buildTrainingSpreadsheet([repeated, original, substituted]);
  assert.deepEqual(exercises.map(({ name, alternativeFor, totals }) => [name, alternativeFor, totals]), [
    ["Bankdrücken", undefined, [250, null, null]],
    ["Kurzhanteldrücken", undefined, [176, null, null]],
    ["Kurzhanteldrücken", "Bankdrücken", [null, 128, 144]],
  ]);
});

test("catalog substitutions align by ID and show the current catalog name", () => {
  const bench = { id: 1, name: "Bankdrücken", position: 0 };
  const dumbbells = { id: 2, exercise_definition_id: 7, name: "Kurzhantel-Bankdrücken", position: 1 };
  const definition = { id: 7, name: dumbbells.name };
  const original = session(1, "2026-11-03T12:00:00", 1, [
    set(1, dumbbells, 1, 22, 8),
    {
      ...set(2, bench, 1, 16, 8),
      alternative_exercise_definition_id: definition.id,
      alternative_exercise_definition: definition,
      alternative_exercise_name: "Alte Bezeichnung",
    },
  ]);
  const repeated = session(2, "2026-11-09T12:00:00", 1, [
    {
      ...set(3, bench, 1, 18, 8),
      alternative_exercise_definition_id: definition.id,
      alternative_exercise_definition: definition,
      alternative_exercise_name: "Anderer historischer Name",
    },
  ]);

  const { exercises } = buildTrainingSpreadsheet([repeated, original]);
  assert.deepEqual(exercises.map(({ name, alternativeFor, totals }) => [name, alternativeFor, totals]), [
    ["Kurzhantel-Bankdrücken", "Bankdrücken", [128, 144]],
    ["Kurzhantel-Bankdrücken", undefined, [176, null]],
  ]);
});
