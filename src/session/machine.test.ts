import type { EditorExercise } from '@/db/queries/programs';

import {
  MIN_REST_SEC,
  PREPARE_SEC,
  type SessionState,
  createSessionState,
  restRemainingSec,
  sessionReducer,
  shouldLock,
} from './machine';
import { buildSessionPlan } from './plan';

const T0 = 1_700_000_000_000;

function editorExercise(name: string, setCount: number, restSec: number | null): EditorExercise {
  return {
    id: 1,
    exerciseId: 11,
    name,
    muscleGroup: 'pectoraux',
    orderIndex: 0,
    restSec,
    supersetGroup: null,
    notes: null,
    sets: Array.from({ length: setCount }, (_, i) => ({
      id: 100 + i,
      orderIndex: i,
      targetReps: 10,
      targetWeight: 60,
      kind: 'work' as const,
      restSecOverride: null,
    })),
  };
}

function makeState(setCount = 3, restSec = 60, lockEnabled = true): SessionState {
  return createSessionState({
    sessionId: 1,
    workoutId: 1,
    workoutName: 'Push',
    lockEnabled,
    steps: buildSessionPlan([editorExercise('Développé couché', setCount, restSec)], 90),
    now: T0,
  });
}

/** Drives the machine through a list of actions. */
function run(state: SessionState, actions: Parameters<typeof sessionReducer>[1][]): SessionState {
  return actions.reduce(sessionReducer, state);
}

describe('session lifecycle', () => {
  it('starts with a preparation countdown', () => {
    const state = sessionReducer(makeState(), { type: 'START', now: T0 });

    expect(state.phase).toBe('preparing');
    expect(state.prepareEndsAt).toBe(T0 + PREPARE_SEC * 1000);
  });

  it('finishes immediately when the workout has no sets', () => {
    const empty = createSessionState({
      sessionId: 1,
      workoutId: 1,
      workoutName: 'Vide',
      lockEnabled: true,
      steps: [],
      now: T0,
    });

    expect(sessionReducer(empty, { type: 'START', now: T0 }).phase).toBe('finished');
  });

  it('walks set → logging → rest → next set', () => {
    const state = run(makeState(), [
      { type: 'START', now: T0 },
      { type: 'PREPARE_ELAPSED', now: T0 + 5_000 },
      { type: 'COMPLETE_SET', now: T0 + 45_000 },
      { type: 'CONFIRM_SET', now: T0 + 50_000, reps: 10, weight: 60, rpe: 8 },
    ]);

    expect(state.phase).toBe('resting');
    expect(state.restEndsAt).toBe(T0 + 50_000 + 60_000);
    expect(state.log).toHaveLength(1);
    expect(state.log[0]).toMatchObject({ reps: 10, weight: 60, rpe: 8, stepIndex: 0 });

    const next = sessionReducer(state, { type: 'REST_ELAPSED', now: T0 + 110_000 });
    expect(next.phase).toBe('set_active');
    expect(next.stepIndex).toBe(1);
    expect(next.restEndsAt).toBeNull();
  });

  it('records how long the rest actually lasted', () => {
    const resting = run(makeState(), [
      { type: 'START', now: T0 },
      { type: 'PREPARE_ELAPSED', now: T0 + 5_000 },
      { type: 'CONFIRM_SET', now: T0 + 50_000, reps: 10, weight: 60, rpe: null },
    ]);

    const skipped = sessionReducer(resting, { type: 'SKIP_REST', now: T0 + 70_000 });
    expect(skipped.log[0].restTakenSec).toBe(20);
    expect(skipped.stepIndex).toBe(1);
  });

  it('chains straight on when the step carries no rest', () => {
    const state = run(makeState(3, 0), [
      { type: 'START', now: T0 },
      { type: 'PREPARE_ELAPSED', now: T0 + 5_000 },
      { type: 'CONFIRM_SET', now: T0 + 50_000, reps: 10, weight: 60, rpe: null },
    ]);

    expect(state.phase).toBe('set_active');
    expect(state.stepIndex).toBe(1);
  });

  it('finishes after confirming the last set', () => {
    let state = run(makeState(2), [
      { type: 'START', now: T0 },
      { type: 'PREPARE_ELAPSED', now: T0 + 5_000 },
      { type: 'CONFIRM_SET', now: T0 + 50_000, reps: 10, weight: 60, rpe: null },
      { type: 'REST_ELAPSED', now: T0 + 110_000 },
    ]);

    state = sessionReducer(state, { type: 'CONFIRM_SET', now: T0 + 150_000, reps: 8, weight: 60, rpe: null });

    expect(state.phase).toBe('finished');
    expect(state.log).toHaveLength(2);
  });
});

describe('rest controls', () => {
  const resting = run(makeState(), [
    { type: 'START', now: T0 },
    { type: 'PREPARE_ELAPSED', now: T0 + 5_000 },
    { type: 'CONFIRM_SET', now: T0 + 50_000, reps: 10, weight: 60, rpe: null },
  ]);

  it('extends and shortens the countdown', () => {
    const longer = sessionReducer(resting, { type: 'ADJUST_REST', seconds: 30, now: T0 + 55_000 });
    expect(restRemainingSec(longer, T0 + 55_000)).toBe(85);

    const shorter = sessionReducer(resting, { type: 'ADJUST_REST', seconds: -15, now: T0 + 55_000 });
    expect(restRemainingSec(shorter, T0 + 55_000)).toBe(40);
  });

  it('never shortens rest below the floor', () => {
    const state = sessionReducer(resting, { type: 'ADJUST_REST', seconds: -600, now: T0 + 55_000 });
    expect(restRemainingSec(state, T0 + 55_000)).toBe(MIN_REST_SEC);
  });

  it('reports zero once the deadline has passed', () => {
    expect(restRemainingSec(resting, T0 + 999_000)).toBe(0);
  });
});

describe('pause and interruption', () => {
  const resting = run(makeState(), [
    { type: 'START', now: T0 },
    { type: 'PREPARE_ELAPSED', now: T0 + 5_000 },
    { type: 'CONFIRM_SET', now: T0 + 50_000, reps: 10, weight: 60, rpe: null },
  ]);

  it('freezes the rest countdown while paused', () => {
    const paused = sessionReducer(resting, { type: 'PAUSE', now: T0 + 60_000 });
    expect(paused.phase).toBe('paused');
    // 10s elapsed of 60s, and the countdown must not move for the next minute.
    expect(restRemainingSec(paused, T0 + 60_000)).toBe(50);
    expect(restRemainingSec(paused, T0 + 120_000)).toBe(50);

    const resumed = sessionReducer(paused, { type: 'RESUME', now: T0 + 120_000 });
    expect(resumed.phase).toBe('resting');
    expect(restRemainingSec(resumed, T0 + 120_000)).toBe(50);
  });

  it('flags a manual unpin during a set as interrupted', () => {
    const active = run(makeState(), [
      { type: 'START', now: T0 },
      { type: 'PREPARE_ELAPSED', now: T0 + 5_000 },
    ]);

    const interrupted = sessionReducer(active, { type: 'PIN_LOST', now: T0 + 20_000 });
    expect(interrupted.phase).toBe('interrupted');

    const back = sessionReducer(interrupted, { type: 'RESUME_AFTER_INTERRUPT', now: T0 + 40_000 });
    expect(back.phase).toBe('set_active');
  });

  it('ignores an unpin signal while resting — the phone is meant to be free', () => {
    expect(sessionReducer(resting, { type: 'PIN_LOST', now: T0 + 60_000 })).toBe(resting);
  });
});

describe('shouldLock', () => {
  it('locks during effort and releases during rest', () => {
    const active = run(makeState(), [
      { type: 'START', now: T0 },
      { type: 'PREPARE_ELAPSED', now: T0 + 5_000 },
    ]);
    expect(shouldLock(active)).toBe(true);
    expect(shouldLock(sessionReducer(active, { type: 'COMPLETE_SET', now: T0 + 6_000 }))).toBe(true);

    const resting = sessionReducer(active, {
      type: 'CONFIRM_SET',
      now: T0 + 50_000,
      reps: 10,
      weight: 60,
      rpe: null,
    });
    expect(shouldLock(resting)).toBe(false);
  });

  it('never locks when the program has locking disabled', () => {
    const active = run(makeState(3, 60, false), [
      { type: 'START', now: T0 },
      { type: 'PREPARE_ELAPSED', now: T0 + 5_000 },
    ]);
    expect(shouldLock(active)).toBe(false);
  });
});

describe('manual navigation', () => {
  it('jumps to another step and clamps out-of-range targets', () => {
    const active = run(makeState(), [
      { type: 'START', now: T0 },
      { type: 'PREPARE_ELAPSED', now: T0 + 5_000 },
    ]);

    expect(sessionReducer(active, { type: 'GO_TO_STEP', index: 2, now: T0 + 10_000 }).stepIndex).toBe(2);
    expect(sessionReducer(active, { type: 'GO_TO_STEP', index: 99, now: T0 + 10_000 }).stepIndex).toBe(2);
    expect(sessionReducer(active, { type: 'GO_TO_STEP', index: -5, now: T0 + 10_000 }).stepIndex).toBe(0);
  });

  it('replaces the log entry when a step is redone', () => {
    let state = run(makeState(), [
      { type: 'START', now: T0 },
      { type: 'PREPARE_ELAPSED', now: T0 + 5_000 },
      { type: 'CONFIRM_SET', now: T0 + 50_000, reps: 10, weight: 60, rpe: null },
      { type: 'SKIP_REST', now: T0 + 60_000 },
      { type: 'GO_TO_STEP', index: 0, now: T0 + 70_000 },
    ]);

    state = sessionReducer(state, { type: 'CONFIRM_SET', now: T0 + 80_000, reps: 12, weight: 65, rpe: null });

    expect(state.log.filter((l) => l.stepIndex === 0)).toHaveLength(1);
    expect(state.log[0]).toMatchObject({ reps: 12, weight: 65 });
  });
});
