import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Colors, MuscleGroupColors, Spacing, type MuscleGroup } from '@/constants/theme';
import {
  addPlannedSet,
  getWorkout,
  getWorkoutContents,
  moveInArray,
  removePlannedSet,
  removeWorkoutExercise,
  reorderWorkoutExercises,
  updatePlannedSet,
  updateWorkoutExercise,
  type EditorExercise,
} from '@/db/queries/programs';
import type { SetKind } from '@/db/schema';
import { buildSessionPlan, planTotals } from '@/session/plan';
import {
  Body,
  Button,
  Caption,
  Card,
  Chip,
  Divider,
  EmptyState,
  IconButton,
  Row,
  Screen,
  Subtitle,
} from '@/ui';
import { Prompt } from '@/ui/prompt';

const KIND_LABEL: Record<SetKind, string> = {
  warmup: 'Échauffement',
  work: 'Travail',
  failure: 'Échec',
};

const KIND_ORDER: SetKind[] = ['warmup', 'work', 'failure'];

const KIND_COLOR: Record<SetKind, string> = {
  warmup: Colors.warn,
  work: Colors.accent,
  failure: Colors.danger,
};

export default function WorkoutEditorScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const workoutId = Number(id);

  const workout = getWorkout(workoutId);
  const [contents, setContents] = useState<EditorExercise[]>([]);
  const [weightEditing, setWeightEditing] = useState<{ id: number; value: string } | null>(null);
  const [restEditing, setRestEditing] = useState<{ id: number; value: string } | null>(null);

  const reload = useCallback(() => setContents(getWorkoutContents(workoutId)), [workoutId]);

  // Reloads after returning from the exercise picker.
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  if (!workout) {
    return (
      <Screen>
        <EmptyState title="Séance introuvable" message="Elle a peut-être été supprimée." />
      </Screen>
    );
  }

  const mutate = (fn: () => void) => {
    fn();
    reload();
  };

  const totals = planTotals(buildSessionPlan(contents, workout.defaultRestSec));

  const move = (index: number, direction: -1 | 1) =>
    mutate(() =>
      reorderWorkoutExercises(
        moveInArray(
          contents.map((c) => c.id),
          index,
          index + direction,
        ),
      ),
    );

  const cycleSuperset = (exercise: EditorExercise) => {
    // null → A → B → null. Adjacent exercises sharing a letter run as a superset.
    const next = exercise.supersetGroup === null ? 'A' : exercise.supersetGroup === 'A' ? 'B' : null;
    mutate(() => updateWorkoutExercise(exercise.id, { supersetGroup: next }));
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: workout.name }} />

      <Card>
        <Row style={styles.spread}>
          <View style={styles.flex}>
            <Caption>APERÇU DE LA SÉANCE</Caption>
            <Subtitle>
              {totals.exerciseCount} exercices · {totals.setCount} séries
            </Subtitle>
            <Caption>
              Repos cumulé {Math.round(totals.restSeconds / 60)} min · repos par défaut{' '}
              {workout.defaultRestSec}s
            </Caption>
          </View>
        </Row>
      </Card>

      {contents.length === 0 ? (
        <EmptyState
          title="Séance vide"
          message="Ajoutez des exercices depuis la bibliothèque."
          action={
            <Button
              label="Ajouter un exercice"
              onPress={() => router.push(`/exercises/pick?workoutId=${workoutId}`)}
            />
          }
        />
      ) : (
        <View style={styles.list}>
          {contents.map((exercise, index) => (
            <Card key={exercise.id}>
              <Row style={styles.spread}>
                <View style={styles.flex}>
                  <Row>
                    {exercise.supersetGroup ? (
                      <View style={styles.supersetBadge}>
                        <Caption style={styles.supersetText}>{exercise.supersetGroup}</Caption>
                      </View>
                    ) : null}
                    <Subtitle style={styles.flex}>{exercise.name}</Subtitle>
                  </Row>
                  <Caption
                    style={{
                      color:
                        MuscleGroupColors[exercise.muscleGroup as MuscleGroup] ?? Colors.textMuted,
                    }}>
                    {exercise.muscleGroup} · repos{' '}
                    {exercise.restSec ?? workout.defaultRestSec}s
                    {exercise.restSec == null ? ' (défaut)' : ''}
                  </Caption>
                </View>
                <Row>
                  <IconButton
                    glyph="↑"
                    label="Monter"
                    disabled={index === 0}
                    onPress={() => move(index, -1)}
                  />
                  <IconButton
                    glyph="↓"
                    label="Descendre"
                    disabled={index === contents.length - 1}
                    onPress={() => move(index, 1)}
                  />
                </Row>
              </Row>

              <Divider />

              {exercise.sets.map((set, setIndex) => (
                <Row key={set.id} style={styles.setRow}>
                  <Caption style={styles.setNumber}>#{setIndex + 1}</Caption>

                  <Chip
                    label={KIND_LABEL[set.kind]}
                    color={KIND_COLOR[set.kind]}
                    selected={set.kind !== 'work'}
                    onPress={() =>
                      mutate(() =>
                        updatePlannedSet(set.id, {
                          kind: KIND_ORDER[(KIND_ORDER.indexOf(set.kind) + 1) % KIND_ORDER.length],
                        }),
                      )
                    }
                  />

                  <IconButton
                    glyph="−"
                    label="Moins de répétitions"
                    onPress={() =>
                      mutate(() =>
                        updatePlannedSet(set.id, { targetReps: Math.max(1, set.targetReps - 1) }),
                      )
                    }
                  />
                  <Body style={styles.reps}>{set.targetReps}</Body>
                  <IconButton
                    glyph="+"
                    label="Plus de répétitions"
                    onPress={() =>
                      mutate(() => updatePlannedSet(set.id, { targetReps: set.targetReps + 1 }))
                    }
                  />

                  <Chip
                    label={set.targetWeight != null ? `${set.targetWeight} kg` : '— kg'}
                    onPress={() =>
                      setWeightEditing({
                        id: set.id,
                        value: set.targetWeight != null ? String(set.targetWeight) : '',
                      })
                    }
                  />

                  <IconButton
                    glyph="✕"
                    label="Supprimer la série"
                    tone="danger"
                    disabled={exercise.sets.length === 1}
                    onPress={() => mutate(() => removePlannedSet(set.id))}
                  />
                </Row>
              ))}

              <Row>
                <Button
                  label="+ Série"
                  variant="secondary"
                  onPress={() => mutate(() => addPlannedSet(exercise.id))}
                  style={styles.flex}
                />
                <Button
                  label={exercise.supersetGroup ? `Superset ${exercise.supersetGroup}` : 'Superset'}
                  variant="ghost"
                  onPress={() => cycleSuperset(exercise)}
                  style={styles.flex}
                />
                <IconButton
                  glyph="⋯"
                  label="Options de l’exercice"
                  onPress={() =>
                    Alert.alert(exercise.name, undefined, [
                      {
                        text: 'Repos de cet exercice',
                        onPress: () =>
                          setRestEditing({
                            id: exercise.id,
                            value: String(exercise.restSec ?? workout.defaultRestSec),
                          }),
                      },
                      {
                        text: 'Retirer de la séance',
                        style: 'destructive',
                        onPress: () => mutate(() => removeWorkoutExercise(exercise.id)),
                      },
                      { text: 'Annuler', style: 'cancel' },
                    ])
                  }
                />
              </Row>
            </Card>
          ))}

          <Button
            label="Ajouter un exercice"
            variant="secondary"
            onPress={() => router.push(`/exercises/pick?workoutId=${workoutId}`)}
          />
          <Button
            label="Lancer la séance"
            onPress={() => router.push(`/session/${workoutId}`)}
            disabled={totals.setCount === 0}
          />
        </View>
      )}

      <Prompt
        visible={weightEditing != null}
        title="Charge cible"
        message="En kg. Laissez vide pour ne pas fixer de charge."
        label="Poids"
        initialValue={weightEditing?.value ?? ''}
        onCancel={() => setWeightEditing(null)}
        onConfirm={(value) => {
          const weight = Number.parseFloat(value.replace(',', '.'));
          if (weightEditing) {
            mutate(() =>
              updatePlannedSet(weightEditing.id, {
                targetWeight: Number.isFinite(weight) ? weight : null,
              }),
            );
          }
          setWeightEditing(null);
        }}
      />

      <Prompt
        visible={restEditing != null}
        title="Repos de l’exercice"
        message="En secondes. Remplace le repos par défaut de la séance."
        label="Secondes"
        initialValue={restEditing?.value ?? ''}
        onCancel={() => setRestEditing(null)}
        onConfirm={(value) => {
          const seconds = Number.parseInt(value, 10);
          if (restEditing) {
            mutate(() =>
              updateWorkoutExercise(restEditing.id, {
                restSec: Number.isFinite(seconds) && seconds >= 0 ? seconds : null,
              }),
            );
          }
          setRestEditing(null);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.md },
  spread: { justifyContent: 'space-between' },
  flex: { flex: 1 },
  setRow: { flexWrap: 'wrap' },
  setNumber: { width: 24 },
  reps: { minWidth: 32, textAlign: 'center', fontWeight: '700' },
  supersetBadge: {
    backgroundColor: Colors.rest,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  supersetText: { color: Colors.onRest, fontWeight: '800' },
});
