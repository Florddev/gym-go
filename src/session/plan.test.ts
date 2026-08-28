import type { EditorExercise } from '@/db/queries/programs';

import { SUPERSET_TRANSITION_SEC, WARMUP_REST_CAP_SEC, buildSessionPlan, planTotals } from './plan';

let nextId = 1;

function exercise(
  name: string,
  sets: { reps?: number; kind?: 'warmup' | 'work' | 'failure'; restOverride?: number }[],
  options: { restSec?: number | null; supersetGroup?: string | null } = {},
): EditorExercise {
  const id = nextId++;
  return {
    id,
    exerciseId: id * 100,
    name,
    muscleGroup: 'pectoraux',
    orderIndex: 0,
    restSec: options.restSec ?? null,
    supersetGroup: options.supersetGroup ?? null,
    notes: null,
    sets: sets.map((s, i) => ({
      id: id * 1000 + i,
      orderIndex: i,
      targetReps: s.reps ?? 10,
      targetWeight: null,
      kind: s.kind ?? 'work',
      restSecOverride: s.restOverride ?? null,
    })),
  };
}

beforeEach(() => {
  nextId = 1;
});

describe('buildSessionPlan', () => {
  it('flattens one exercise into one step per set', () => {
    const steps = buildSessionPlan([exercise('Développé couché', [{}, {}, {}])], 90);

    expect(steps).toHaveLength(3);
    expect(steps.map((s) => s.setNumber)).toEqual([1, 2, 3]);
    expect(steps.every((s) => s.setCount === 3)).toBe(true);
  });

  it('never rests after the final set of the workout', () => {
    const steps = buildSessionPlan([exercise('Squat', [{}, {}])], 120);

    expect(steps[0].restSec).toBe(120);
    expect(steps[1].restSec).toBe(0);
  });

  it('resolves rest set override > exercise > workout default', () => {
    const steps = buildSessionPlan(
      [exercise('Rowing', [{ restOverride: 30 }, {}, {}], { restSec: 60 })],
      150,
    );

    expect(steps[0].restSec).toBe(30); // set override
    expect(steps[1].restSec).toBe(60); // exercise level
    expect(buildSessionPlan([exercise('Curl', [{}, {}])], 45)[0].restSec).toBe(45); // workout default
  });

  it('caps rest after a warmup set', () => {
    const steps = buildSessionPlan([exercise('Squat', [{ kind: 'warmup' }, {}, {}])], 180);

    expect(steps[0].restSec).toBe(WARMUP_REST_CAP_SEC);
    expect(steps[1].restSec).toBe(180);
  });

  it('alternates superset members round by round', () => {
    const steps = buildSessionPlan(
      [
        exercise('Curl', [{}, {}], { supersetGroup: 'A', restSec: 90 }),
        exercise('Extension', [{}, {}], { supersetGroup: 'A', restSec: 90 }),
      ],
      120,
    );

    expect(steps.map((s) => `${s.exerciseName} #${s.setNumber}`)).toEqual([
      'Curl #1',
      'Extension #1',
      'Curl #2',
      'Extension #2',
    ]);
    expect(steps.map((s) => s.supersetLabel)).toEqual(['A1', 'A2', 'A1', 'A2']);
    // Short transition inside a round, real rest after the last member.
    expect(steps[0].restSec).toBe(SUPERSET_TRANSITION_SEC);
    expect(steps[1].restSec).toBe(90);
    expect(steps[2].restSec).toBe(SUPERSET_TRANSITION_SEC);
    expect(steps[3].restSec).toBe(0);
  });

  it('handles superset members with unequal set counts', () => {
    const steps = buildSessionPlan(
      [
        exercise('A1', [{}, {}, {}], { supersetGroup: 'B' }),
        exercise('A2', [{}], { supersetGroup: 'B' }),
      ],
      60,
    );

    expect(steps.map((s) => s.exerciseName)).toEqual(['A1', 'A2', 'A1', 'A1']);
    // Rounds 2 and 3 have a single member, so it carries the real rest.
    expect(steps[2].restSec).toBe(60);
  });

  it('does not merge non-adjacent exercises sharing a letter', () => {
    const steps = buildSessionPlan(
      [
        exercise('First', [{}], { supersetGroup: 'A' }),
        exercise('Middle', [{}]),
        exercise('Last', [{}], { supersetGroup: 'A' }),
      ],
      60,
    );

    expect(steps.map((s) => s.exerciseName)).toEqual(['First', 'Middle', 'Last']);
  });

  it('returns an empty plan for an empty workout', () => {
    expect(buildSessionPlan([], 90)).toEqual([]);
  });
});

describe('planTotals', () => {
  it('counts sets, work sets and total rest', () => {
    const steps = buildSessionPlan(
      [exercise('Squat', [{ kind: 'warmup' }, {}, {}], { restSec: 60 })],
      60,
    );

    expect(planTotals(steps)).toEqual({
      setCount: 3,
      workSets: 2,
      restSeconds: WARMUP_REST_CAP_SEC + 60,
      exerciseCount: 1,
    });
  });
});
