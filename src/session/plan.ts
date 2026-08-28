import type { SetKind } from '@/db/schema';
import type { EditorExercise } from '@/db/queries/programs';

/** One atomic unit of work: a single set of a single exercise. */
export type SessionStep = {
  index: number;
  workoutExerciseId: number;
  exerciseId: number;
  exerciseName: string;
  muscleGroup: string;
  plannedSetId: number;
  /** 1-based position within its own exercise. */
  setNumber: number;
  setCount: number;
  kind: SetKind;
  targetReps: number;
  targetWeight: number | null;
  /** Resolved rest to take AFTER this step, in seconds. 0 means chain straight on. */
  restSec: number;
  supersetGroup: string | null;
  /** Label shown during the step, e.g. "A2". */
  supersetLabel: string | null;
};

/** A warmup never deserves a full working rest. */
export const WARMUP_REST_CAP_SEC = 60;
/** Time to walk between two stations of a superset. */
export const SUPERSET_TRANSITION_SEC = 15;

function resolveRest(
  setRestOverride: number | null,
  exerciseRest: number | null,
  workoutDefaultRest: number,
  kind: SetKind,
): number {
  const base = setRestOverride ?? exerciseRest ?? workoutDefaultRest;
  return kind === 'warmup' ? Math.min(base, WARMUP_REST_CAP_SEC) : base;
}

/**
 * Flattens a workout into the ordered list of sets the session will walk through.
 *
 * Supersets alternate round by round (A1·s1 → A2·s1 → A1·s2 → A2·s2…), with only
 * a short transition between members and the real rest after the last member of
 * each round. The final step of the workout never carries a rest.
 */
export function buildSessionPlan(
  contents: EditorExercise[],
  workoutDefaultRestSec: number,
): SessionStep[] {
  const steps: Omit<SessionStep, 'index'>[] = [];

  // Group consecutive exercises that share a superset letter.
  const blocks: EditorExercise[][] = [];
  for (const ex of contents) {
    const previous = blocks.at(-1);
    const sameGroup =
      previous &&
      ex.supersetGroup != null &&
      previous[0].supersetGroup != null &&
      previous[0].supersetGroup === ex.supersetGroup;

    if (sameGroup) previous.push(ex);
    else blocks.push([ex]);
  }

  for (const block of blocks) {
    if (block.length === 1) {
      const ex = block[0];
      ex.sets.forEach((set, i) => {
        steps.push({
          workoutExerciseId: ex.id,
          exerciseId: ex.exerciseId,
          exerciseName: ex.name,
          muscleGroup: ex.muscleGroup,
          plannedSetId: set.id,
          setNumber: i + 1,
          setCount: ex.sets.length,
          kind: set.kind,
          targetReps: set.targetReps,
          targetWeight: set.targetWeight,
          restSec: resolveRest(set.restSecOverride, ex.restSec, workoutDefaultRestSec, set.kind),
          supersetGroup: null,
          supersetLabel: null,
        });
      });
      continue;
    }

    const rounds = Math.max(...block.map((ex) => ex.sets.length));
    for (let round = 0; round < rounds; round += 1) {
      const membersThisRound = block.filter((ex) => ex.sets[round] != null);

      membersThisRound.forEach((ex, memberIndex) => {
        const set = ex.sets[round];
        const isLastOfRound = memberIndex === membersThisRound.length - 1;
        steps.push({
          workoutExerciseId: ex.id,
          exerciseId: ex.exerciseId,
          exerciseName: ex.name,
          muscleGroup: ex.muscleGroup,
          plannedSetId: set.id,
          setNumber: round + 1,
          setCount: ex.sets.length,
          kind: set.kind,
          targetReps: set.targetReps,
          targetWeight: set.targetWeight,
          restSec: isLastOfRound
            ? resolveRest(set.restSecOverride, ex.restSec, workoutDefaultRestSec, set.kind)
            : SUPERSET_TRANSITION_SEC,
          supersetGroup: ex.supersetGroup,
          supersetLabel: `${ex.supersetGroup}${memberIndex + 1}`,
        });
      });
    }
  }

  // The workout ends on a set, not on a rest.
  if (steps.length) steps[steps.length - 1].restSec = 0;

  return steps.map((step, index) => ({ ...step, index }));
}

export function planTotals(steps: SessionStep[]) {
  const workSets = steps.filter((s) => s.kind !== 'warmup').length;
  const restSeconds = steps.reduce((sum, s) => sum + s.restSec, 0);
  const exerciseIds = new Set(steps.map((s) => s.workoutExerciseId));
  return { setCount: steps.length, workSets, restSeconds, exerciseCount: exerciseIds.size };
}
