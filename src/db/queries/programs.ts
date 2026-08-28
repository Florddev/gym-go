import { asc, eq, inArray, isNull, sql } from 'drizzle-orm';

import { db } from '../client';
import { exercises, plannedSets, programs, workoutExercises, workouts } from '../schema';
import type { SetKind } from '../schema';

// ---------------------------------------------------------------------------
// Programs
// ---------------------------------------------------------------------------

export function programsWithCountsQuery() {
  return db
    .select({
      id: programs.id,
      name: programs.name,
      description: programs.description,
      lockEnabled: programs.lockEnabled,
      createdAt: programs.createdAt,
      workoutCount: sql<number>`count(${workouts.id})`,
    })
    .from(programs)
    .leftJoin(workouts, eq(workouts.programId, programs.id))
    .where(isNull(programs.archivedAt))
    .groupBy(programs.id)
    .orderBy(asc(programs.createdAt));
}

export function getProgram(id: number) {
  return db.select().from(programs).where(eq(programs.id, id)).get();
}

export function createProgram(name: string, description?: string): number {
  const row = db
    .insert(programs)
    .values({ name: name.trim(), description: description?.trim() || null })
    .returning({ id: programs.id })
    .get();
  return row.id;
}

export function updateProgram(
  id: number,
  patch: Partial<{ name: string; description: string | null; lockEnabled: boolean }>,
) {
  db.update(programs).set(patch).where(eq(programs.id, id)).run();
}

export function deleteProgram(id: number) {
  db.delete(programs).where(eq(programs.id, id)).run();
}

export function archiveProgram(id: number) {
  db.update(programs).set({ archivedAt: new Date() }).where(eq(programs.id, id)).run();
}

/** Deep copy: program → workouts → exercises → planned sets. */
export function duplicateProgram(id: number): number | null {
  const source = getProgram(id);
  if (!source) return null;

  return db.transaction((tx) => {
    const clone = tx
      .insert(programs)
      .values({
        name: `${source.name} (copie)`,
        description: source.description,
        lockEnabled: source.lockEnabled,
      })
      .returning({ id: programs.id })
      .get();

    const srcWorkouts = tx.select().from(workouts).where(eq(workouts.programId, id)).all();
    for (const w of srcWorkouts) {
      const newWorkout = tx
        .insert(workouts)
        .values({
          programId: clone.id,
          name: w.name,
          orderIndex: w.orderIndex,
          defaultRestSec: w.defaultRestSec,
          notes: w.notes,
        })
        .returning({ id: workouts.id })
        .get();
      copyWorkoutContents(tx, w.id, newWorkout.id);
    }

    return clone.id;
  });
}

// ---------------------------------------------------------------------------
// Workouts
// ---------------------------------------------------------------------------

export function workoutsWithCountsQuery(programId: number) {
  return db
    .select({
      id: workouts.id,
      name: workouts.name,
      orderIndex: workouts.orderIndex,
      defaultRestSec: workouts.defaultRestSec,
      exerciseCount: sql<number>`count(distinct ${workoutExercises.id})`,
      setCount: sql<number>`count(${plannedSets.id})`,
    })
    .from(workouts)
    .leftJoin(workoutExercises, eq(workoutExercises.workoutId, workouts.id))
    .leftJoin(plannedSets, eq(plannedSets.workoutExerciseId, workoutExercises.id))
    .where(eq(workouts.programId, programId))
    .groupBy(workouts.id)
    .orderBy(asc(workouts.orderIndex));
}

export function getWorkout(id: number) {
  return db.select().from(workouts).where(eq(workouts.id, id)).get();
}

export function createWorkout(programId: number, name: string): number {
  const next = db
    .select({ n: sql<number>`coalesce(max(${workouts.orderIndex}), -1) + 1` })
    .from(workouts)
    .where(eq(workouts.programId, programId))
    .get();

  const row = db
    .insert(workouts)
    .values({ programId, name: name.trim(), orderIndex: next?.n ?? 0 })
    .returning({ id: workouts.id })
    .get();
  return row.id;
}

export function updateWorkout(
  id: number,
  patch: Partial<{ name: string; defaultRestSec: number; notes: string | null }>,
) {
  db.update(workouts).set(patch).where(eq(workouts.id, id)).run();
}

export function deleteWorkout(id: number) {
  db.delete(workouts).where(eq(workouts.id, id)).run();
}

export function duplicateWorkout(id: number): number | null {
  const source = getWorkout(id);
  if (!source) return null;

  return db.transaction((tx) => {
    const next = tx
      .select({ n: sql<number>`coalesce(max(${workouts.orderIndex}), -1) + 1` })
      .from(workouts)
      .where(eq(workouts.programId, source.programId))
      .get();

    const clone = tx
      .insert(workouts)
      .values({
        programId: source.programId,
        name: `${source.name} (copie)`,
        orderIndex: next?.n ?? 0,
        defaultRestSec: source.defaultRestSec,
        notes: source.notes,
      })
      .returning({ id: workouts.id })
      .get();

    copyWorkoutContents(tx, id, clone.id);
    return clone.id;
  });
}

/** Shared by duplicateProgram and duplicateWorkout. */
function copyWorkoutContents(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  fromWorkoutId: number,
  toWorkoutId: number,
) {
  const srcExercises = tx
    .select()
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, fromWorkoutId))
    .all();

  for (const we of srcExercises) {
    const newWe = tx
      .insert(workoutExercises)
      .values({
        workoutId: toWorkoutId,
        exerciseId: we.exerciseId,
        orderIndex: we.orderIndex,
        restSec: we.restSec,
        supersetGroup: we.supersetGroup,
        notes: we.notes,
      })
      .returning({ id: workoutExercises.id })
      .get();

    const srcSets = tx
      .select()
      .from(plannedSets)
      .where(eq(plannedSets.workoutExerciseId, we.id))
      .all();

    if (srcSets.length) {
      tx.insert(plannedSets)
        .values(
          srcSets.map((s) => ({
            workoutExerciseId: newWe.id,
            orderIndex: s.orderIndex,
            targetReps: s.targetReps,
            targetWeight: s.targetWeight,
            kind: s.kind,
            restSecOverride: s.restSecOverride,
          })),
        )
        .run();
    }
  }
}

// ---------------------------------------------------------------------------
// Workout exercises + planned sets (the editor)
// ---------------------------------------------------------------------------

export type EditorExercise = {
  id: number;
  exerciseId: number;
  name: string;
  muscleGroup: string;
  orderIndex: number;
  restSec: number | null;
  supersetGroup: string | null;
  notes: string | null;
  sets: {
    id: number;
    orderIndex: number;
    targetReps: number;
    targetWeight: number | null;
    kind: SetKind;
    restSecOverride: number | null;
  }[];
};

/** Full editor payload for a workout, ordered. */
export function getWorkoutContents(workoutId: number): EditorExercise[] {
  const rows = db
    .select({
      id: workoutExercises.id,
      exerciseId: workoutExercises.exerciseId,
      name: exercises.name,
      muscleGroup: exercises.muscleGroup,
      orderIndex: workoutExercises.orderIndex,
      restSec: workoutExercises.restSec,
      supersetGroup: workoutExercises.supersetGroup,
      notes: workoutExercises.notes,
    })
    .from(workoutExercises)
    .innerJoin(exercises, eq(exercises.id, workoutExercises.exerciseId))
    .where(eq(workoutExercises.workoutId, workoutId))
    .orderBy(asc(workoutExercises.orderIndex))
    .all();

  if (!rows.length) return [];

  const sets = db
    .select()
    .from(plannedSets)
    .where(
      inArray(
        plannedSets.workoutExerciseId,
        rows.map((r) => r.id),
      ),
    )
    .orderBy(asc(plannedSets.orderIndex))
    .all();

  return rows.map((r) => ({
    ...r,
    sets: sets
      .filter((s) => s.workoutExerciseId === r.id)
      .map((s) => ({
        id: s.id,
        orderIndex: s.orderIndex,
        targetReps: s.targetReps,
        targetWeight: s.targetWeight,
        kind: s.kind,
        restSecOverride: s.restSecOverride,
      })),
  }));
}

/** Live-query handle used by the editor screen to re-render after writes. */
export function workoutExercisesQuery(workoutId: number) {
  return db
    .select({ id: workoutExercises.id })
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, workoutId));
}

const DEFAULT_SET_COUNT = 3;
const DEFAULT_REPS = 10;

export function addExerciseToWorkout(workoutId: number, exerciseId: number): number {
  return db.transaction((tx) => {
    const next = tx
      .select({ n: sql<number>`coalesce(max(${workoutExercises.orderIndex}), -1) + 1` })
      .from(workoutExercises)
      .where(eq(workoutExercises.workoutId, workoutId))
      .get();

    const we = tx
      .insert(workoutExercises)
      .values({ workoutId, exerciseId, orderIndex: next?.n ?? 0 })
      .returning({ id: workoutExercises.id })
      .get();

    // Start with a usable default rather than an empty exercise.
    tx.insert(plannedSets)
      .values(
        Array.from({ length: DEFAULT_SET_COUNT }, (_, i) => ({
          workoutExerciseId: we.id,
          orderIndex: i,
          targetReps: DEFAULT_REPS,
          kind: 'work' as SetKind,
        })),
      )
      .run();

    return we.id;
  });
}

export function removeWorkoutExercise(workoutExerciseId: number) {
  db.delete(workoutExercises).where(eq(workoutExercises.id, workoutExerciseId)).run();
}

export function updateWorkoutExercise(
  id: number,
  patch: Partial<{ restSec: number | null; supersetGroup: string | null; notes: string | null }>,
) {
  db.update(workoutExercises).set(patch).where(eq(workoutExercises.id, id)).run();
}

export function addPlannedSet(workoutExerciseId: number) {
  db.transaction((tx) => {
    const last = tx
      .select()
      .from(plannedSets)
      .where(eq(plannedSets.workoutExerciseId, workoutExerciseId))
      .orderBy(asc(plannedSets.orderIndex))
      .all()
      .at(-1);

    tx.insert(plannedSets)
      .values({
        workoutExerciseId,
        orderIndex: (last?.orderIndex ?? -1) + 1,
        // Repeat the previous set — pyramids are edited from a sensible base.
        targetReps: last?.targetReps ?? DEFAULT_REPS,
        targetWeight: last?.targetWeight ?? null,
        kind: last?.kind ?? 'work',
      })
      .run();
  });
}

export function removePlannedSet(id: number) {
  db.delete(plannedSets).where(eq(plannedSets.id, id)).run();
}

export function updatePlannedSet(
  id: number,
  patch: Partial<{
    targetReps: number;
    targetWeight: number | null;
    kind: SetKind;
    restSecOverride: number | null;
  }>,
) {
  db.update(plannedSets).set(patch).where(eq(plannedSets.id, id)).run();
}

// ---------------------------------------------------------------------------
// Reordering
// ---------------------------------------------------------------------------

/** Pure helper — moves an item and returns the new array. Unit-tested. */
export function moveInArray<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  if (from < 0 || from >= next.length || to < 0 || to >= next.length) return next;
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function reorderWorkouts(orderedIds: number[]) {
  db.transaction((tx) => {
    orderedIds.forEach((id, index) => {
      tx.update(workouts).set({ orderIndex: index }).where(eq(workouts.id, id)).run();
    });
  });
}

export function reorderWorkoutExercises(orderedIds: number[]) {
  db.transaction((tx) => {
    orderedIds.forEach((id, index) => {
      tx.update(workoutExercises).set({ orderIndex: index }).where(eq(workoutExercises.id, id)).run();
    });
  });
}
