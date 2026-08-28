import { and, asc, eq, like, sql } from 'drizzle-orm';

import type { Equipment, MuscleGroup } from '@/constants/theme';

import { db } from '../client';
import { exercises, workoutExercises } from '../schema';

export function exercisesQuery(search?: string, muscleGroup?: MuscleGroup | null) {
  const filters = [];
  if (search?.trim()) filters.push(like(exercises.name, `%${search.trim()}%`));
  if (muscleGroup) filters.push(eq(exercises.muscleGroup, muscleGroup));

  return db
    .select()
    .from(exercises)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(asc(exercises.muscleGroup), asc(exercises.name));
}

export function getExercise(id: number) {
  return db.select().from(exercises).where(eq(exercises.id, id)).get();
}

export function createCustomExercise(input: {
  name: string;
  muscleGroup: MuscleGroup;
  equipment: Equipment;
  instructions?: string;
}): number {
  const row = db
    .insert(exercises)
    .values({ ...input, name: input.name.trim(), isCustom: true })
    .returning({ id: exercises.id })
    .get();
  return row.id;
}

export function updateExercise(
  id: number,
  patch: Partial<{ name: string; muscleGroup: MuscleGroup; equipment: Equipment; instructions: string }>,
) {
  db.update(exercises).set(patch).where(eq(exercises.id, id)).run();
}

/** How many workouts reference this exercise — deletion is blocked while > 0. */
export function exerciseUsageCount(id: number): number {
  const row = db
    .select({ n: sql<number>`count(*)` })
    .from(workoutExercises)
    .where(eq(workoutExercises.exerciseId, id))
    .get();
  return row?.n ?? 0;
}

export function deleteExercise(id: number): { ok: boolean; reason?: string } {
  const usage = exerciseUsageCount(id);
  if (usage > 0) {
    return { ok: false, reason: `Utilisé dans ${usage} séance${usage > 1 ? 's' : ''}.` };
  }
  db.delete(exercises).where(eq(exercises.id, id)).run();
  return { ok: true };
}
