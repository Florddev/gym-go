import { and, desc, eq, isNotNull, sql } from 'drizzle-orm';

import { db } from '../client';
import type { SessionStatus, SetKind } from '../schema';
import { programs, sessionSets, sessions, workouts } from '../schema';

export function startSession(workoutId: number): number {
  const meta = db
    .select({ workoutName: workouts.name, programName: programs.name })
    .from(workouts)
    .innerJoin(programs, eq(programs.id, workouts.programId))
    .where(eq(workouts.id, workoutId))
    .get();

  const row = db
    .insert(sessions)
    .values({
      workoutId,
      workoutName: meta?.workoutName ?? 'Séance',
      programName: meta?.programName ?? null,
      startedAt: new Date(),
      status: 'active',
    })
    .returning({ id: sessions.id })
    .get();

  return row.id;
}

/** At most one session is active at a time; this is the crash-resume entry point. */
export function getActiveSession() {
  return db
    .select()
    .from(sessions)
    .where(eq(sessions.status, 'active'))
    .orderBy(desc(sessions.startedAt))
    .get();
}

export function saveSessionState(sessionId: number, state: unknown) {
  db.update(sessions)
    .set({ state: JSON.stringify(state) })
    .where(eq(sessions.id, sessionId))
    .run();
}

export function finishSession(sessionId: number, status: Exclude<SessionStatus, 'active'>) {
  db.update(sessions).set({ status, endedAt: new Date() }).where(eq(sessions.id, sessionId)).run();
}

export type RecordedSet = {
  sessionId: number;
  exerciseId: number;
  exerciseName: string;
  workoutExerciseId: number | null;
  plannedSetId: number | null;
  orderIndex: number;
  kind: SetKind;
  targetReps: number | null;
  actualReps: number | null;
  actualWeight: number | null;
  rpe?: number | null;
  restTakenSec?: number | null;
};

export function recordSet(input: RecordedSet): number {
  const row = db
    .insert(sessionSets)
    .values({ ...input, completedAt: new Date() })
    .returning({ id: sessionSets.id })
    .get();
  return row.id;
}

export function updateRecordedRest(sessionSetId: number, restTakenSec: number) {
  db.update(sessionSets).set({ restTakenSec }).where(eq(sessionSets.id, sessionSetId)).run();
}

// ---------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------

export function sessionHistoryQuery() {
  return db
    .select({
      id: sessions.id,
      workoutName: sessions.workoutName,
      programName: sessions.programName,
      startedAt: sessions.startedAt,
      endedAt: sessions.endedAt,
      status: sessions.status,
      setCount: sql<number>`count(${sessionSets.id})`,
      volume: sql<number>`coalesce(sum(${sessionSets.actualWeight} * ${sessionSets.actualReps}), 0)`,
    })
    .from(sessions)
    .leftJoin(sessionSets, eq(sessionSets.sessionId, sessions.id))
    .where(sql`${sessions.status} != 'active'`)
    .groupBy(sessions.id)
    .orderBy(desc(sessions.startedAt));
}

export function getSession(id: number) {
  return db.select().from(sessions).where(eq(sessions.id, id)).get();
}

export function getSessionSets(sessionId: number) {
  return db
    .select()
    .from(sessionSets)
    .where(eq(sessionSets.sessionId, sessionId))
    .orderBy(sessionSets.orderIndex)
    .all();
}

export function deleteSession(id: number) {
  db.delete(sessions).where(eq(sessions.id, id)).run();
}

/** Sets that were actually completed, newest first — used for prefilling and PRs. */
export function completedSetsForExercise(exerciseId: number, limit = 200) {
  return db
    .select()
    .from(sessionSets)
    .where(and(eq(sessionSets.exerciseId, exerciseId), isNotNull(sessionSets.completedAt)))
    .orderBy(desc(sessionSets.completedAt))
    .limit(limit)
    .all();
}
