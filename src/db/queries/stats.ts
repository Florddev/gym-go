import { epley1RM, suggestNextWeight } from '@/session/metrics';

import { completedSetsForExercise } from './sessions';

export { epley1RM, suggestNextWeight };

export type LastPerformance = {
  weight: number | null;
  reps: number | null;
  completedAt: Date | null;
};

/**
 * What the user did last time on this exercise, per set index.
 * Drives prefilling: a set should open with the last known load, not a blank field.
 */
export function lastPerformanceBySetIndex(exerciseId: number): Map<number, LastPerformance> {
  const result = new Map<number, LastPerformance>();
  for (const s of lastSessionSets(exerciseId)) {
    if (!result.has(s.orderIndex)) {
      result.set(s.orderIndex, {
        weight: s.actualWeight,
        reps: s.actualReps,
        completedAt: s.completedAt,
      });
    }
  }
  return result;
}

/** Every set of this exercise from the most recent session that included it. */
export function lastSessionSets(exerciseId: number) {
  const sets = completedSetsForExercise(exerciseId, 60);
  if (!sets.length) return [];

  // completedSetsForExercise is newest-first, so the first session id is the latest.
  const latestSessionId = sets[0].sessionId;
  return sets.filter((s) => s.sessionId === latestSessionId);
}

export type ExerciseHint = {
  bySetIndex: Map<number, LastPerformance>;
  /** Load to propose this time, when every target was hit last time. */
  suggestedWeight: number | null;
  bestE1RM: number;
};

/**
 * Single lookup for the logging screen: what was done last time, whether a load
 * bump is warranted, and the bar to beat for a personal record.
 */
export function exerciseHint(exerciseId: number): ExerciseHint {
  const last = lastSessionSets(exerciseId);
  return {
    bySetIndex: lastPerformanceBySetIndex(exerciseId),
    suggestedWeight: suggestNextWeight(last),
    bestE1RM: exerciseRecords(exerciseId).bestE1RM,
  };
}

export type ExerciseRecord = {
  bestWeight: number;
  bestE1RM: number;
  bestVolumeSet: number;
};

export function exerciseRecords(exerciseId: number): ExerciseRecord {
  const sets = completedSetsForExercise(exerciseId, 500);
  let bestWeight = 0;
  let bestE1RM = 0;
  let bestVolumeSet = 0;

  for (const s of sets) {
    const w = s.actualWeight ?? 0;
    const r = s.actualReps ?? 0;
    if (w > bestWeight) bestWeight = w;
    const e = epley1RM(w, r);
    if (e > bestE1RM) bestE1RM = e;
    if (w * r > bestVolumeSet) bestVolumeSet = w * r;
  }

  return { bestWeight, bestE1RM, bestVolumeSet };
}

/**
 * Is this set a personal record? Compared against history *excluding* the set
 * itself, so it must be called before recording.
 */
export function isPersonalRecord(exerciseId: number, weight: number, reps: number): boolean {
  if (weight <= 0 || reps <= 0) return false;
  const { bestE1RM } = exerciseRecords(exerciseId);
  return epley1RM(weight, reps) > bestE1RM;
}

export type ProgressionPoint = { date: Date; e1RM: number; topWeight: number };

/** One point per session: the best estimated 1RM reached that day. */
export function progressionSeries(exerciseId: number): ProgressionPoint[] {
  const sets = completedSetsForExercise(exerciseId, 500);
  const bySession = new Map<number, ProgressionPoint>();

  for (const s of sets) {
    if (!s.completedAt) continue;
    const e = epley1RM(s.actualWeight ?? 0, s.actualReps ?? 0);
    const current = bySession.get(s.sessionId);
    if (!current) {
      bySession.set(s.sessionId, {
        date: s.completedAt,
        e1RM: e,
        topWeight: s.actualWeight ?? 0,
      });
    } else {
      current.e1RM = Math.max(current.e1RM, e);
      current.topWeight = Math.max(current.topWeight, s.actualWeight ?? 0);
    }
  }

  return [...bySession.values()].sort((a, b) => a.date.getTime() - b.date.getTime());
}

