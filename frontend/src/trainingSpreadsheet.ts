import type { TrainingExercise, TrainingSession, TrainingSessionSet } from "./api/client";

type SpreadsheetCell = { set: TrainingSessionSet; volume: number };

type SpreadsheetRow = {
  key: string;
  setIndex: number;
  cells: (SpreadsheetCell | null)[];
};

export type SpreadsheetExercise = {
  key: string;
  name: string;
  alternativeFor?: string;
  rows: SpreadsheetRow[];
  totals: (number | null)[];
};

export function normalizeTrainingExerciseName(name: string) {
  return name.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("de-DE");
}

export function trainingAlternativeExercise(set: TrainingSessionSet): { definitionId: number | null; name: string } | null {
  const definition = set.alternative_exercise_definition;
  const name = definition?.name ?? set.alternative_exercise_name?.trim();
  return name ? { definitionId: set.alternative_exercise_definition_id ?? definition?.id ?? null, name } : null;
}

function compareExerciseOrder(first: TrainingExercise, second: TrainingExercise) {
  return first.position - second.position || first.id - second.id;
}

function exerciseKeys(sessions: readonly TrainingSession[]) {
  const exercisesByPlan = new Map<number, Map<number, TrainingExercise>>();
  for (const session of sessions) {
    const plan = exercisesByPlan.get(session.plan_id) ?? new Map<number, TrainingExercise>();
    for (const { exercise } of session.sets) plan.set(exercise.id, exercise);
    exercisesByPlan.set(session.plan_id, plan);
  }

  const keys = new Map<number, string>();
  for (const plan of exercisesByPlan.values()) {
    const countByExercise = new Map<string, number>();
    for (const exercise of [...plan.values()].sort(compareExerciseOrder)) {
      const identity = exercise.exercise_definition_id == null
        ? `name:${normalizeTrainingExerciseName(exercise.name)}`
        : `definition:${exercise.exercise_definition_id}`;
      // A plan can include the same exercise more than once. Rank its IDs across
      // all selected sessions so skipping one does not move the others.
      const occurrence = (countByExercise.get(identity) ?? 0) + 1;
      countByExercise.set(identity, occurrence);
      keys.set(exercise.id, JSON.stringify([identity, occurrence]));
    }
  }
  return keys;
}

export function buildTrainingSpreadsheet(input: readonly TrainingSession[]): {
  sessions: TrainingSession[];
  exercises: SpreadsheetExercise[];
} {
  const sessions = [...input].sort((first, second) =>
    new Date(first.trained_at).getTime() - new Date(second.trained_at).getTime() || first.id - second.id,
  );
  const keys = exerciseKeys(sessions);
  const exercises = new Map<string, Omit<SpreadsheetExercise, "rows"> & { rows: Map<string, SpreadsheetRow> }>();

  for (const [column, session] of sessions.entries()) {
    const sets = [...session.sets].sort((first, second) =>
      compareExerciseOrder(first.exercise, second.exercise) || first.set_index - second.set_index || first.id - second.id,
    );
    const setOccurrences = new Map<string, number>();
    for (const set of sets) {
      const plannedKey = keys.get(set.exercise.id) ?? `exercise:${set.exercise.id}`;
      const alternative = trainingAlternativeExercise(set);
      const key = alternative
        ? JSON.stringify([plannedKey, alternative.definitionId == null
          ? `name:${normalizeTrainingExerciseName(alternative.name)}`
          : `definition:${alternative.definitionId}`])
        : plannedKey;
      let exercise = exercises.get(key);
      if (!exercise) {
        exercise = {
          key,
          name: alternative?.name ?? set.exercise.name,
          alternativeFor: alternative ? set.exercise.name : undefined,
          rows: new Map(),
          totals: Array(sessions.length).fill(null),
        };
        exercises.set(key, exercise);
      }

      // Duplicate set indices are allowed by the API. Keep every recorded set.
      const setKey = JSON.stringify([set.exercise.id, key, set.set_index]);
      const occurrence = (setOccurrences.get(setKey) ?? 0) + 1;
      setOccurrences.set(setKey, occurrence);
      const rowKey = `${set.set_index}:${occurrence}`;
      let row = exercise.rows.get(rowKey);
      if (!row) {
        row = { key: rowKey, setIndex: set.set_index, cells: Array(sessions.length).fill(null) };
        exercise.rows.set(rowKey, row);
      }

      const volume = set.weight_kg * set.reps;
      row.cells[column] = { set, volume };
      exercise.totals[column] = (exercise.totals[column] ?? 0) + volume;
    }
  }

  return {
    sessions,
    exercises: [...exercises.values()].map(({ rows, ...exercise }) => ({
      ...exercise,
      rows: [...rows.values()].sort((first, second) => first.setIndex - second.setIndex),
    })),
  };
}
