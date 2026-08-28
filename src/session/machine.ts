import type { SetKind } from '@/db/schema';

import type { SessionStep } from './plan';

export type SessionPhase =
  | 'idle'
  /** Short countdown before the first set: time to put the phone down. */
  | 'preparing'
  /** Phone is locked to the app — the set is being performed. */
  | 'set_active'
  /** Still locked, but capturing reps/weight. */
  | 'logging'
  /** Phone is released — the rest countdown is running. */
  | 'resting'
  | 'paused'
  /** The user escaped screen pinning by hand. */
  | 'interrupted'
  | 'finished';

export type LoggedSet = {
  stepIndex: number;
  plannedSetId: number;
  workoutExerciseId: number;
  exerciseId: number;
  exerciseName: string;
  kind: SetKind;
  targetReps: number;
  reps: number;
  weight: number | null;
  rpe: number | null;
  completedAt: number;
  restTakenSec: number | null;
};

export type SessionState = {
  phase: SessionPhase;
  sessionId: number;
  workoutId: number;
  workoutName: string;
  /** Mirrors the program's setting; false means "run the session without pinning". */
  lockEnabled: boolean;
  /**
   * Frozen at session start. Keeping the plan inside the state is what makes a
   * resume exact even if the user edits the workout mid-session.
   */
  steps: SessionStep[];
  stepIndex: number;
  startedAt: number;
  prepareEndsAt: number | null;
  setStartedAt: number | null;
  restStartedAt: number | null;
  /** Absolute epoch ms — never a duration, so drift and process death are non-issues. */
  restEndsAt: number | null;
  pausedAt: number | null;
  /** Phase to return to after PAUSE / interruption. */
  resumePhase: SessionPhase | null;
  log: LoggedSet[];
};

export type SessionAction =
  | { type: 'START'; now: number }
  | { type: 'PREPARE_ELAPSED'; now: number }
  | { type: 'COMPLETE_SET'; now: number }
  | { type: 'CONFIRM_SET'; now: number; reps: number; weight: number | null; rpe: number | null }
  | { type: 'REST_ELAPSED'; now: number }
  | { type: 'SKIP_REST'; now: number }
  | { type: 'ADJUST_REST'; seconds: number; now: number }
  | { type: 'PAUSE'; now: number }
  | { type: 'RESUME'; now: number }
  | { type: 'PIN_LOST'; now: number }
  | { type: 'RESUME_AFTER_INTERRUPT'; now: number }
  | { type: 'GO_TO_STEP'; index: number; now: number }
  | { type: 'ABORT'; now: number };

/** Countdown before the first set. */
export const PREPARE_SEC = 5;
/** How long before rest ends the user gets an audible warning (the grace period). */
export const REST_WARNING_SEC = 10;
/** Rest can never be shortened below this by the -15s control. */
export const MIN_REST_SEC = 5;

export function createSessionState(input: {
  sessionId: number;
  workoutId: number;
  workoutName: string;
  lockEnabled: boolean;
  steps: SessionStep[];
  now: number;
}): SessionState {
  return {
    phase: 'idle',
    sessionId: input.sessionId,
    workoutId: input.workoutId,
    workoutName: input.workoutName,
    lockEnabled: input.lockEnabled,
    steps: input.steps,
    stepIndex: 0,
    startedAt: input.now,
    prepareEndsAt: null,
    setStartedAt: null,
    restStartedAt: null,
    restEndsAt: null,
    pausedAt: null,
    resumePhase: null,
    log: [],
  };
}

export function currentStep(state: SessionState): SessionStep | null {
  return state.steps[state.stepIndex] ?? null;
}

export function isLastStep(state: SessionState): boolean {
  return state.stepIndex >= state.steps.length - 1;
}

/** Seconds left on the rest countdown, floored at 0. */
export function restRemainingSec(state: SessionState, now: number): number {
  if (state.restEndsAt == null) return 0;
  const reference = state.pausedAt ?? now;
  return Math.max(0, Math.ceil((state.restEndsAt - reference) / 1000));
}

/** True while the phone should be pinned to the app. */
export function shouldLock(state: SessionState): boolean {
  if (!state.lockEnabled) return false;
  return state.phase === 'preparing' || state.phase === 'set_active' || state.phase === 'logging';
}

function startSet(state: SessionState, stepIndex: number, now: number): SessionState {
  return {
    ...state,
    phase: 'set_active',
    stepIndex,
    setStartedAt: now,
    restStartedAt: null,
    restEndsAt: null,
    resumePhase: null,
    pausedAt: null,
  };
}

function finish(state: SessionState): SessionState {
  return {
    ...state,
    phase: 'finished',
    restEndsAt: null,
    restStartedAt: null,
    pausedAt: null,
    resumePhase: null,
  };
}

/**
 * The whole session logic, as a pure function. No timers, no native calls, no
 * database — every transition is driven by an explicit `now`.
 */
export function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  switch (action.type) {
    case 'START': {
      if (state.phase !== 'idle') return state;
      if (!state.steps.length) return finish(state);
      return {
        ...state,
        phase: 'preparing',
        startedAt: action.now,
        prepareEndsAt: action.now + PREPARE_SEC * 1000,
      };
    }

    case 'PREPARE_ELAPSED': {
      if (state.phase !== 'preparing') return state;
      return startSet(state, state.stepIndex, action.now);
    }

    case 'COMPLETE_SET': {
      if (state.phase !== 'set_active') return state;
      return { ...state, phase: 'logging' };
    }

    case 'CONFIRM_SET': {
      if (state.phase !== 'logging' && state.phase !== 'set_active') return state;
      const step = currentStep(state);
      if (!step) return state;

      const entry: LoggedSet = {
        stepIndex: state.stepIndex,
        plannedSetId: step.plannedSetId,
        workoutExerciseId: step.workoutExerciseId,
        exerciseId: step.exerciseId,
        exerciseName: step.exerciseName,
        kind: step.kind,
        targetReps: step.targetReps,
        reps: action.reps,
        weight: action.weight,
        rpe: action.rpe,
        completedAt: action.now,
        restTakenSec: null,
      };

      // Re-confirming a step already logged (after GO_TO_STEP) replaces the entry.
      const log = [...state.log.filter((l) => l.stepIndex !== state.stepIndex), entry].sort(
        (a, b) => a.stepIndex - b.stepIndex,
      );

      const next = { ...state, log };

      if (isLastStep(state)) return finish(next);

      if (step.restSec <= 0) return startSet(next, state.stepIndex + 1, action.now);

      return {
        ...next,
        phase: 'resting',
        restStartedAt: action.now,
        restEndsAt: action.now + step.restSec * 1000,
        pausedAt: null,
        resumePhase: null,
      };
    }

    case 'REST_ELAPSED':
    case 'SKIP_REST': {
      if (state.phase !== 'resting') return state;

      const restTaken =
        state.restStartedAt != null ? Math.round((action.now - state.restStartedAt) / 1000) : null;

      const log = state.log.map((l) =>
        l.stepIndex === state.stepIndex ? { ...l, restTakenSec: restTaken } : l,
      );

      return startSet({ ...state, log }, state.stepIndex + 1, action.now);
    }

    case 'ADJUST_REST': {
      if (state.phase !== 'resting' || state.restEndsAt == null) return state;
      const floor = action.now + MIN_REST_SEC * 1000;
      return {
        ...state,
        restEndsAt: Math.max(floor, state.restEndsAt + action.seconds * 1000),
      };
    }

    case 'PAUSE': {
      if (state.phase === 'paused' || state.phase === 'finished' || state.phase === 'idle') return state;
      return { ...state, phase: 'paused', pausedAt: action.now, resumePhase: state.phase };
    }

    case 'RESUME': {
      if (state.phase !== 'paused' || state.pausedAt == null) return state;
      // Shift every deadline by the paused duration so nothing expires while frozen.
      const delta = action.now - state.pausedAt;
      return {
        ...state,
        phase: state.resumePhase ?? 'set_active',
        pausedAt: null,
        resumePhase: null,
        restEndsAt: state.restEndsAt != null ? state.restEndsAt + delta : null,
        restStartedAt: state.restStartedAt != null ? state.restStartedAt + delta : null,
        prepareEndsAt: state.prepareEndsAt != null ? state.prepareEndsAt + delta : null,
      };
    }

    case 'PIN_LOST': {
      // Only meaningful while the phone was supposed to be locked.
      if (state.phase !== 'set_active' && state.phase !== 'logging' && state.phase !== 'preparing') {
        return state;
      }
      return { ...state, phase: 'interrupted', pausedAt: action.now, resumePhase: state.phase };
    }

    case 'RESUME_AFTER_INTERRUPT': {
      if (state.phase !== 'interrupted') return state;
      const delta = state.pausedAt != null ? action.now - state.pausedAt : 0;
      return {
        ...state,
        phase: state.resumePhase ?? 'set_active',
        pausedAt: null,
        resumePhase: null,
        prepareEndsAt: state.prepareEndsAt != null ? state.prepareEndsAt + delta : null,
      };
    }

    case 'GO_TO_STEP': {
      if (state.phase === 'finished' || state.phase === 'idle') return state;
      const index = Math.max(0, Math.min(action.index, state.steps.length - 1));
      return startSet(state, index, action.now);
    }

    case 'ABORT':
      return { ...state, phase: 'finished', restEndsAt: null, pausedAt: null, resumePhase: null };

    default:
      return state;
  }
}
