/**
 * Pure training maths. No database, no native calls — everything here is
 * unit-tested and reused by the stats queries and the session UI.
 */

/**
 * Estimated 1-rep max, Epley formula. Above ~12 reps the estimate degrades, so
 * treat high-rep sets as indicative only.
 */
export function epley1RM(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  return weight * (1 + reps / 30);
}

export type AttemptedSet = {
  targetReps: number | null;
  actualReps: number | null;
  actualWeight: number | null;
};

/**
 * Progression suggestion: if every logged set hit its target reps, propose the
 * next load step. Conservative by design — it only ever suggests.
 */
export function suggestNextWeight(lastSets: AttemptedSet[], stepKg = 2.5): number | null {
  const usable = lastSets.filter((s) => s.actualWeight != null && s.actualReps != null);
  if (!usable.length) return null;

  const allHit = usable.every((s) => (s.actualReps ?? 0) >= (s.targetReps ?? Number.POSITIVE_INFINITY));
  if (!allHit) return null;

  const topWeight = Math.max(...usable.map((s) => s.actualWeight ?? 0));
  return topWeight > 0 ? topWeight + stepKg : null;
}

/** Total load moved: Σ weight × reps. */
export function totalVolume(sets: { actualWeight: number | null; actualReps: number | null }[]): number {
  return sets.reduce((sum, s) => sum + (s.actualWeight ?? 0) * (s.actualReps ?? 0), 0);
}
