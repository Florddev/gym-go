import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { create } from 'zustand';

import GymKiosk, { isKioskSupported } from '@/modules/gym-kiosk';
import { getProgram, getWorkout, getWorkoutContents } from '@/db/queries/programs';
import {
  finishSession,
  getActiveSession,
  recordSet,
  saveSessionState,
  startSession,
} from '@/db/queries/sessions';

import {
  REST_WARNING_SEC,
  type SessionAction,
  type SessionState,
  createSessionState,
  currentStep,
  restRemainingSec,
  sessionReducer,
  shouldLock,
} from './machine';
import { buildSessionPlan } from './plan';

export type SessionSettings = {
  /** Draw the countdown bubble above other apps during rest. */
  floatingCountdown: boolean;
  /** Turn on Do Not Disturb for the duration of the session. */
  doNotDisturb: boolean;
  /** Speak the next exercise when rest ends. */
  voiceCues: boolean;
  haptics: boolean;
};

export const DEFAULT_SESSION_SETTINGS: SessionSettings = {
  floatingCountdown: true,
  doNotDisturb: true,
  voiceCues: true,
  haptics: true,
};

type SessionStore = {
  state: SessionState | null;
  settings: SessionSettings;
  /** Set when the phone could not be pinned, so the UI can explain why. */
  lockError: string | null;
  warned: boolean;

  setSettings: (patch: Partial<SessionSettings>) => void;
  begin: (workoutId: number) => boolean;
  resumeActive: () => boolean;
  dispatch: (action: SessionAction) => void;
  tick: (now: number) => void;
  clear: () => void;
};

function speak(text: string, enabled: boolean) {
  if (!enabled) return;
  Speech.stop();
  Speech.speak(text, { language: 'fr-FR', rate: 1.0 });
}

function buzz(style: Haptics.NotificationFeedbackType, enabled: boolean) {
  if (!enabled) return;
  void Haptics.notificationAsync(style).catch(() => {});
}

export const useSessionStore = create<SessionStore>((set, get) => {
  /**
   * Applies every side effect implied by a transition. Kept out of the reducer so
   * the engine stays pure and unit-testable.
   */
  function applyEffects(previous: SessionState | null, next: SessionState) {
    const { settings } = get();
    const wasLocked = previous ? shouldLock(previous) : false;
    const nowLocked = shouldLock(next);
    const phaseChanged = previous?.phase !== next.phase;

    if (isKioskSupported) {
      if (nowLocked && !wasLocked) {
        GymKiosk.setImmersive(true);
        GymKiosk.setKeepAwake(true);
        GymKiosk.startPinning()
          .then(() => set({ lockError: null }))
          .catch((error: Error) => set({ lockError: error.message }));
      } else if (!nowLocked && wasLocked) {
        GymKiosk.setImmersive(false);
        void GymKiosk.stopPinning().catch(() => {});
      }

      if (phaseChanged) {
        if (next.phase === 'resting' && next.restEndsAt != null) {
          const step = currentStep(next);
          GymKiosk.startRestTimer(
            next.restEndsAt,
            step ? `Ensuite : ${step.exerciseName}` : 'Prochaine série',
            settings.floatingCountdown,
          );
        } else {
          GymKiosk.cancelRestTimer();
        }
      }

      if (next.phase === 'finished') {
        GymKiosk.setKeepAwake(false);
        if (settings.doNotDisturb) GymKiosk.setDoNotDisturb(false);
      }
    }

    if (!phaseChanged) return;

    switch (next.phase) {
      case 'set_active': {
        const step = currentStep(next);
        if (step) {
          speak(
            `${step.exerciseName}, série ${step.setNumber} sur ${step.setCount}, ${step.targetReps} répétitions`,
            settings.voiceCues,
          );
        }
        buzz(Haptics.NotificationFeedbackType.Success, settings.haptics);
        break;
      }
      case 'resting':
        buzz(Haptics.NotificationFeedbackType.Success, settings.haptics);
        break;
      case 'finished':
        speak('Séance terminée', settings.voiceCues);
        buzz(Haptics.NotificationFeedbackType.Success, settings.haptics);
        break;
      default:
        break;
    }
  }

  function persist(state: SessionState) {
    saveSessionState(state.sessionId, state);
  }

  return {
    state: null,
    settings: DEFAULT_SESSION_SETTINGS,
    lockError: null,
    warned: false,

    setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

    begin: (workoutId) => {
      const workout = getWorkout(workoutId);
      if (!workout) return false;

      const contents = getWorkoutContents(workoutId);
      const steps = buildSessionPlan(contents, workout.defaultRestSec);
      if (!steps.length) return false;

      const program = getProgram(workout.programId);
      const sessionId = startSession(workoutId);
      const now = Date.now();

      const initial = createSessionState({
        sessionId,
        workoutId,
        workoutName: workout.name,
        lockEnabled: program?.lockEnabled ?? true,
        steps,
        now,
      });

      const { settings } = get();
      if (isKioskSupported && settings.doNotDisturb) GymKiosk.setDoNotDisturb(true);

      const started = sessionReducer(initial, { type: 'START', now });
      set({ state: started, lockError: null, warned: false });
      applyEffects(null, started);
      persist(started);
      return true;
    },

    resumeActive: () => {
      const active = getActiveSession();
      if (!active?.state) return false;

      try {
        const restored = JSON.parse(active.state) as SessionState;
        if (!restored?.steps?.length) return false;

        // Come back paused: the phone is in the user's hand, not on a rack.
        const paused: SessionState =
          restored.phase === 'finished'
            ? restored
            : { ...restored, phase: 'paused', pausedAt: Date.now(), resumePhase: restored.phase };

        set({ state: paused, lockError: null, warned: false });
        return true;
      } catch {
        return false;
      }
    },

    dispatch: (action) => {
      const previous = get().state;
      if (!previous) return;

      const next = sessionReducer(previous, action);
      if (next === previous) return;

      // Persist the set the moment it is confirmed — a crash must not lose work.
      if (action.type === 'CONFIRM_SET') {
        const entry = next.log.find((l) => l.stepIndex === previous.stepIndex);
        if (entry) {
          recordSet({
            sessionId: next.sessionId,
            exerciseId: entry.exerciseId,
            exerciseName: entry.exerciseName,
            workoutExerciseId: entry.workoutExerciseId,
            plannedSetId: entry.plannedSetId,
            orderIndex: entry.stepIndex,
            kind: entry.kind,
            targetReps: entry.targetReps,
            actualReps: entry.reps,
            actualWeight: entry.weight,
            rpe: entry.rpe,
          });
        }
      }

      if (next.phase === 'finished' && previous.phase !== 'finished') {
        finishSession(next.sessionId, action.type === 'ABORT' ? 'aborted' : 'completed');
      }

      set({ state: next, warned: next.phase === 'resting' ? false : get().warned });
      applyEffects(previous, next);
      persist(next);
    },

    tick: (now) => {
      const { state, warned, settings } = get();
      if (!state) return;

      if (state.phase === 'preparing' && state.prepareEndsAt != null && now >= state.prepareEndsAt) {
        get().dispatch({ type: 'PREPARE_ELAPSED', now });
        return;
      }

      if (state.phase !== 'resting') return;

      const remaining = restRemainingSec(state, now);

      // The grace period: warn before the lock comes back, never surprise the user.
      if (!warned && remaining <= REST_WARNING_SEC && remaining > 0) {
        set({ warned: true });
        buzz(Haptics.NotificationFeedbackType.Warning, settings.haptics);
        const step = state.steps[state.stepIndex + 1];
        speak(step ? `Dans ${remaining} secondes : ${step.exerciseName}` : 'Reprise imminente', settings.voiceCues);
      }

      if (remaining <= 0) {
        get().dispatch({ type: 'REST_ELAPSED', now });
      }
    },

    clear: () => {
      if (isKioskSupported) {
        GymKiosk.cancelRestTimer();
        GymKiosk.setKeepAwake(false);
        GymKiosk.setImmersive(false);
        void GymKiosk.stopPinning().catch(() => {});
      }
      set({ state: null, lockError: null, warned: false });
    },
  };
});
