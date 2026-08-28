import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { epley1RM, exerciseHint } from '@/db/queries/stats';
import GymKiosk, { isKioskSupported } from '@/modules/gym-kiosk';
import {
  REST_WARNING_SEC,
  currentStep,
  restRemainingSec,
  shouldLock,
  type SessionState,
} from '@/session/machine';
import { useSessionStore } from '@/session/store';
import { Body, Button, Caption, Card, Chip, Row, Screen, Stepper, Subtitle, Title } from '@/ui';

export default function SessionScreen() {
  const router = useRouter();
  const { workoutId, resume } = useLocalSearchParams<{ workoutId: string; resume?: string }>();

  const state = useSessionStore((s) => s.state);
  const lockError = useSessionStore((s) => s.lockError);
  const settings = useSessionStore((s) => s.settings);
  const begin = useSessionStore((s) => s.begin);
  const resumeActive = useSessionStore((s) => s.resumeActive);
  const dispatch = useSessionStore((s) => s.dispatch);
  const tick = useSessionStore((s) => s.tick);
  const clear = useSessionStore((s) => s.clear);

  const [now, setNow] = useState(() => Date.now());
  const started = useRef(false);

  // -- Bootstrap -------------------------------------------------------------
  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const ok = resume === '1' ? resumeActive() : begin(Number(workoutId));
    if (!ok) router.back();
  }, [begin, resume, resumeActive, router, workoutId]);

  // -- Clock -----------------------------------------------------------------
  useEffect(() => {
    const interval = setInterval(() => {
      const value = Date.now();
      setNow(value);
      tick(value);
    }, 250);
    return () => clearInterval(interval);
  }, [tick]);

  // -- Native events ---------------------------------------------------------
  useEffect(() => {
    if (!isKioskSupported) return;

    const subscriptions = [
      GymKiosk.addListener('onRestFinished', () => dispatch({ type: 'REST_ELAPSED', now: Date.now() })),
      GymKiosk.addListener('onRestSkipped', () => dispatch({ type: 'SKIP_REST', now: Date.now() })),
      GymKiosk.addListener('onRestAdjusted', ({ endsAt }) => {
        const current = useSessionStore.getState().state;
        if (!current?.restEndsAt) return;
        dispatch({
          type: 'ADJUST_REST',
          seconds: Math.round((endsAt - current.restEndsAt) / 1000),
          now: Date.now(),
        });
      }),
      GymKiosk.addListener('onPinStateChanged', ({ state: pinState }) => {
        const current = useSessionStore.getState().state;
        if (current && pinState === 'none' && shouldLock(current)) {
          dispatch({ type: 'PIN_LOST', now: Date.now() });
        }
      }),
    ];

    return () => subscriptions.forEach((s) => s.remove());
  }, [dispatch]);

  // Coming back to the foreground during a locked phase must re-arm pinning.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) => {
      if (status !== 'active' || !isKioskSupported) return;
      const current = useSessionStore.getState().state;
      if (current && shouldLock(current) && GymKiosk.getPinState() === 'none') {
        void GymKiosk.startPinning().catch(() => {});
      }
    });
    return () => subscription.remove();
  }, []);

  // Hardware back never leaves a running session by accident.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      const current = useSessionStore.getState().state;
      return current != null && current.phase !== 'finished';
    });
    return () => subscription.remove();
  }, []);

  const leave = useCallback(() => {
    clear();
    router.replace('/');
  }, [clear, router]);

  if (!state) {
    return (
      <Screen>
        <Body>Préparation…</Body>
      </Screen>
    );
  }

  const step = currentStep(state);
  const background =
    state.phase === 'resting' ? Colors.restBg : shouldLock(state) ? Colors.effortBg : Colors.bg;

  return (
    <Screen background={background} scroll={false} padded={false}>
      <View style={styles.container}>
        <SessionHeader state={state} onAbort={leave} />

        {lockError ? (
          <Card style={styles.warning}>
            <Caption style={{ color: Colors.warn }}>VERROUILLAGE INDISPONIBLE</Caption>
            <Body style={styles.muted}>
              {lockError} — la séance continue sans épinglage. Activez « Épinglage d’écran » dans
              les réglages Android.
            </Body>
          </Card>
        ) : null}

        <View style={styles.body}>
          {state.phase === 'preparing' ? <PreparingView state={state} now={now} /> : null}
          {state.phase === 'set_active' ? (
            <ActiveView state={state} onDone={() => dispatch({ type: 'COMPLETE_SET', now: Date.now() })} />
          ) : null}
          {state.phase === 'logging' ? (
            <LoggingView
              state={state}
              onConfirm={(reps, weight, rpe) =>
                dispatch({ type: 'CONFIRM_SET', now: Date.now(), reps, weight, rpe })
              }
            />
          ) : null}
          {state.phase === 'resting' ? (
            <RestingView
              state={state}
              now={now}
              onAdjust={(seconds) => {
                dispatch({ type: 'ADJUST_REST', seconds, now: Date.now() });
                if (isKioskSupported) GymKiosk.adjustRestTimer(seconds);
              }}
              onSkip={() => dispatch({ type: 'SKIP_REST', now: Date.now() })}
            />
          ) : null}
          {state.phase === 'paused' || state.phase === 'interrupted' ? (
            <PausedView
              state={state}
              onResume={() =>
                dispatch({
                  type: state.phase === 'interrupted' ? 'RESUME_AFTER_INTERRUPT' : 'RESUME',
                  now: Date.now(),
                })
              }
              onAbort={() => {
                dispatch({ type: 'ABORT', now: Date.now() });
              }}
            />
          ) : null}
          {state.phase === 'finished' ? (
            <FinishedView state={state} now={now} onClose={leave} />
          ) : null}
        </View>

        {step && state.phase !== 'finished' ? (
          <Caption style={styles.progress}>
            Série {state.stepIndex + 1} / {state.steps.length}
            {settings.floatingCountdown && state.phase === 'resting' ? ' · bulle active' : ''}
          </Caption>
        ) : null}
      </View>
    </Screen>
  );
}

// ---------------------------------------------------------------------------
// Phase views
// ---------------------------------------------------------------------------

function SessionHeader({ state, onAbort }: { state: SessionState; onAbort: () => void }) {
  return (
    <Row style={styles.header}>
      <View style={styles.flex}>
        <Caption>{state.workoutName.toUpperCase()}</Caption>
        <Body style={styles.muted}>
          {state.phase === 'resting' ? 'Téléphone libre' : shouldLock(state) ? 'Téléphone verrouillé' : 'Séance'}
        </Body>
      </View>
      {/* The emergency exit. Always reachable, deliberately hard to hit by accident. */}
      <Pressable
        accessibilityLabel="Quitter la séance (appui long)"
        delayLongPress={2000}
        onLongPress={onAbort}
        style={({ pressed }) => [styles.exit, pressed && { opacity: 0.6 }]}>
        <Caption style={{ color: Colors.danger }}>QUITTER ⏻</Caption>
      </Pressable>
    </Row>
  );
}

function PreparingView({ state, now }: { state: SessionState; now: number }) {
  const step = currentStep(state);
  const remaining = Math.max(0, Math.ceil(((state.prepareEndsAt ?? now) - now) / 1000));
  return (
    <View style={styles.center}>
      <Caption>PRÉPAREZ-VOUS</Caption>
      <Title style={styles.hero}>{remaining}</Title>
      <Subtitle style={styles.centerText}>{step?.exerciseName}</Subtitle>
      <Body style={styles.muted}>Posez le téléphone, il va se verrouiller.</Body>
    </View>
  );
}

function ActiveView({ state, onDone }: { state: SessionState; onDone: () => void }) {
  const step = currentStep(state);
  if (!step) return null;

  return (
    <View style={styles.center}>
      {step.supersetLabel ? <Chip label={`Superset ${step.supersetLabel}`} selected /> : null}
      <Caption>
        SÉRIE {step.setNumber} / {step.setCount}
        {step.kind === 'warmup' ? ' · ÉCHAUFFEMENT' : ''}
        {step.kind === 'failure' ? ' · JUSQU’À L’ÉCHEC' : ''}
      </Caption>
      <Title style={styles.exercise}>{step.exerciseName}</Title>
      <Text style={styles.target}>
        {step.targetReps} reps{step.targetWeight != null ? ` · ${step.targetWeight} kg` : ''}
      </Text>
      <Button label="Série terminée" onPress={onDone} style={styles.primaryAction} />
    </View>
  );
}

function LoggingView({
  state,
  onConfirm,
}: {
  state: SessionState;
  onConfirm: (reps: number, weight: number | null, rpe: number | null) => void;
}) {
  const step = currentStep(state);

  // One lookup: last performance (for prefilling), progression suggestion, PR bar.
  const hint = useMemo(() => (step ? exerciseHint(step.exerciseId) : null), [step]);
  const previous = hint?.bySetIndex.get(state.stepIndex);

  const [reps, setReps] = useState(step?.targetReps ?? 10);
  const [weight, setWeight] = useState(previous?.weight ?? step?.targetWeight ?? 0);
  const [rpe, setRpe] = useState<number | null>(null);

  if (!step) return null;

  const suggestion = hint?.suggestedWeight ?? null;
  const isRecord =
    weight > 0 && (hint?.bestE1RM ?? 0) > 0 && epley1RM(weight, reps) > (hint?.bestE1RM ?? 0);

  return (
    <View style={styles.logging}>
      <Caption>
        {step.exerciseName} · série {step.setNumber}
      </Caption>

      <Caption>RÉPÉTITIONS</Caption>
      <Stepper value={reps} onChange={setReps} min={0} max={200} />

      <Caption>CHARGE</Caption>
      <Stepper value={weight} onChange={setWeight} step={2.5} min={0} max={500} suffix="kg" decimals={1} />

      <Caption>RPE (optionnel)</Caption>
      <Row style={styles.rpeRow}>
        {[6, 7, 8, 9, 10].map((value) => (
          <Chip
            key={value}
            label={String(value)}
            selected={rpe === value}
            onPress={() => setRpe(rpe === value ? null : value)}
          />
        ))}
      </Row>

      {previous?.weight != null ? (
        <Caption>
          Dernière fois : {previous.weight} kg × {previous.reps} reps
        </Caption>
      ) : null}

      {suggestion != null && suggestion !== weight ? (
        <Chip
          label={`Toutes les reps atteintes la dernière fois → essayer ${suggestion} kg`}
          onPress={() => setWeight(suggestion)}
        />
      ) : null}

      {isRecord ? <Caption style={{ color: Colors.accent }}>🏆 RECORD PERSONNEL EN VUE</Caption> : null}

      <Button
        label="Valider et se reposer"
        onPress={() => onConfirm(reps, weight > 0 ? weight : null, rpe)}
        style={styles.primaryAction}
      />
    </View>
  );
}

function RestingView({
  state,
  now,
  onAdjust,
  onSkip,
}: {
  state: SessionState;
  now: number;
  onAdjust: (seconds: number) => void;
  onSkip: () => void;
}) {
  const remaining = restRemainingSec(state, now);
  const next = state.steps[state.stepIndex + 1];
  const warning = remaining <= REST_WARNING_SEC;

  return (
    <View style={styles.center}>
      <Caption style={{ color: warning ? Colors.warn : Colors.rest }}>
        {warning ? 'REPRISE IMMINENTE' : 'REPOS'}
      </Caption>
      <Text style={[styles.countdown, warning && { color: Colors.warn }]}>
        {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
      </Text>

      {next ? (
        <Card style={styles.nextCard}>
          <Caption>ENSUITE</Caption>
          <Subtitle>{next.exerciseName}</Subtitle>
          <Caption>
            Série {next.setNumber} / {next.setCount} · {next.targetReps} reps
            {next.targetWeight != null ? ` · ${next.targetWeight} kg` : ''}
          </Caption>
        </Card>
      ) : null}

      <Row style={styles.restControls}>
        <Button label="−15 s" variant="secondary" onPress={() => onAdjust(-15)} style={styles.flex} />
        <Button label="+30 s" variant="secondary" onPress={() => onAdjust(30)} style={styles.flex} />
      </Row>
      <Button label="Passer le repos" variant="rest" onPress={onSkip} style={styles.primaryAction} />
      <Caption style={styles.centerText}>
        Vous pouvez utiliser votre téléphone. Il se reverrouillera à la fin du décompte.
      </Caption>
    </View>
  );
}

function PausedView({
  state,
  onResume,
  onAbort,
}: {
  state: SessionState;
  onResume: () => void;
  onAbort: () => void;
}) {
  const interrupted = state.phase === 'interrupted';
  return (
    <View style={styles.center}>
      <Caption style={{ color: Colors.warn }}>{interrupted ? 'SÉANCE INTERROMPUE' : 'EN PAUSE'}</Caption>
      <Subtitle style={styles.centerText}>
        {interrupted
          ? 'Vous avez quitté le mode épinglé.'
          : 'La séance est suspendue, les décomptes sont figés.'}
      </Subtitle>
      <Body style={styles.muted}>
        Série {state.stepIndex + 1} / {state.steps.length}
      </Body>
      <Button label="Reprendre" onPress={onResume} style={styles.primaryAction} />
      <Button label="Abandonner la séance" variant="danger" onPress={onAbort} />
    </View>
  );
}

function FinishedView({
  state,
  now,
  onClose,
}: {
  state: SessionState;
  now: number;
  onClose: () => void;
}) {
  const volume = state.log.reduce((sum, l) => sum + (l.weight ?? 0) * l.reps, 0);
  const duration = Math.max(1, Math.round((now - state.startedAt) / 60000));

  return (
    <View style={styles.center}>
      <Caption style={{ color: Colors.accent }}>SÉANCE TERMINÉE</Caption>
      <Title style={styles.centerText}>{state.workoutName}</Title>
      <Card style={styles.summary}>
        <Row style={styles.summaryRow}>
          <SummaryStat label="Séries" value={String(state.log.length)} />
          <SummaryStat label="Volume" value={`${Math.round(volume)} kg`} />
          <SummaryStat label="Durée" value={`${duration} min`} />
        </Row>
      </Card>
      <Button label="Terminer" onPress={onClose} style={styles.primaryAction} />
    </View>
  );
}

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Subtitle>{value}</Subtitle>
      <Caption>{label}</Caption>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: Spacing.lg, gap: Spacing.md },
  header: { justifyContent: 'space-between' },
  flex: { flex: 1 },
  exit: {
    borderWidth: 1,
    borderColor: Colors.danger,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  body: { flex: 1, justifyContent: 'center' },
  center: { alignItems: 'center', gap: Spacing.md },
  centerText: { textAlign: 'center' },
  logging: { gap: Spacing.sm },
  hero: { fontSize: FontSize.hero, color: Colors.accent },
  exercise: { fontSize: FontSize.heading, textAlign: 'center' },
  target: { color: Colors.text, fontSize: FontSize.display, fontWeight: '800' },
  countdown: { color: Colors.rest, fontSize: FontSize.hero, fontWeight: '800' },
  nextCard: { alignSelf: 'stretch' },
  restControls: { alignSelf: 'stretch' },
  primaryAction: { alignSelf: 'stretch', minHeight: 72 },
  progress: { textAlign: 'center' },
  muted: { color: Colors.textMuted },
  warning: { borderColor: Colors.warn },
  summary: { alignSelf: 'stretch' },
  summaryRow: { justifyContent: 'space-around' },
  stat: { alignItems: 'center' },
  rpeRow: { justifyContent: 'space-between' },
});
