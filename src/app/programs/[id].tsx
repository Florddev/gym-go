import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Switch, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import {
  createWorkout,
  deleteWorkout,
  duplicateWorkout,
  getProgram,
  moveInArray,
  reorderWorkouts,
  updateProgram,
  updateWorkout,
  workoutsWithCountsQuery,
} from '@/db/queries/programs';
import {
  Body,
  Button,
  Caption,
  Card,
  Divider,
  EmptyState,
  IconButton,
  Row,
  Screen,
  Subtitle,
} from '@/ui';
import { Prompt } from '@/ui/prompt';

export default function ProgramScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const programId = Number(id);

  const program = getProgram(programId);
  const { data: workouts } = useLiveQuery(workoutsWithCountsQuery(programId), [programId]);

  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<{ id: number; name: string } | null>(null);
  const [restEditing, setRestEditing] = useState<{ id: number; value: string } | null>(null);
  const [lockEnabled, setLockEnabled] = useState(program?.lockEnabled ?? true);

  if (!program) {
    return (
      <Screen>
        <EmptyState title="Programme introuvable" message="Il a peut-être été supprimé." />
      </Screen>
    );
  }

  const move = (index: number, direction: -1 | 1) => {
    const ordered = moveInArray(
      workouts.map((w) => w.id),
      index,
      index + direction,
    );
    reorderWorkouts(ordered);
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: program.name }} />

      <Card>
        <Row style={styles.spread}>
          <View style={styles.flex}>
            <Subtitle>Verrouiller le téléphone</Subtitle>
            <Caption>
              Épingle l’app pendant les séries. Le repos rend le téléphone libre.
            </Caption>
          </View>
          <Switch
            value={lockEnabled}
            onValueChange={(value) => {
              setLockEnabled(value);
              updateProgram(programId, { lockEnabled: value });
            }}
            trackColor={{ true: Colors.accent, false: Colors.border }}
            thumbColor={Colors.text}
          />
        </Row>
      </Card>

      {workouts.length === 0 ? (
        <EmptyState
          title="Aucune séance"
          message="Ajoutez une séance (Push, Pull, Jambes…) puis remplissez-la d’exercices."
          action={<Button label="Ajouter une séance" onPress={() => setCreating(true)} />}
        />
      ) : (
        <View style={styles.list}>
          {workouts.map((workout, index) => (
            <Card key={workout.id}>
              <Row style={styles.spread}>
                <View style={styles.flex}>
                  <Subtitle>{workout.name}</Subtitle>
                  <Caption>
                    {workout.exerciseCount} exercice{workout.exerciseCount > 1 ? 's' : ''} ·{' '}
                    {workout.setCount} série{workout.setCount > 1 ? 's' : ''} · repos{' '}
                    {workout.defaultRestSec}s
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
                    disabled={index === workouts.length - 1}
                    onPress={() => move(index, 1)}
                  />
                </Row>
              </Row>

              <Divider />

              <Row>
                <Button
                  label="Lancer"
                  onPress={() => router.push(`/session/${workout.id}`)}
                  style={styles.flex}
                  disabled={workout.setCount === 0}
                />
                <Button
                  label="Modifier"
                  variant="secondary"
                  onPress={() => router.push(`/workouts/${workout.id}/edit`)}
                  style={styles.flex}
                />
                <IconButton
                  glyph="⋯"
                  label="Options"
                  onPress={() =>
                    Alert.alert(workout.name, undefined, [
                      {
                        text: 'Renommer',
                        onPress: () => setRenaming({ id: workout.id, name: workout.name }),
                      },
                      {
                        text: 'Repos par défaut',
                        onPress: () =>
                          setRestEditing({
                            id: workout.id,
                            value: String(workout.defaultRestSec),
                          }),
                      },
                      { text: 'Dupliquer', onPress: () => duplicateWorkout(workout.id) },
                      {
                        text: 'Supprimer',
                        style: 'destructive',
                        onPress: () => deleteWorkout(workout.id),
                      },
                      { text: 'Annuler', style: 'cancel' },
                    ])
                  }
                />
              </Row>

              {workout.setCount === 0 ? (
                <Body style={styles.warn}>Ajoutez au moins une série pour pouvoir lancer.</Body>
              ) : null}
            </Card>
          ))}

          <Button label="Ajouter une séance" variant="secondary" onPress={() => setCreating(true)} />
        </View>
      )}

      <Prompt
        visible={creating}
        title="Nouvelle séance"
        label="Nom"
        confirmLabel="Créer"
        onCancel={() => setCreating(false)}
        onConfirm={(name) => {
          const workoutId = createWorkout(programId, name);
          setCreating(false);
          router.push(`/workouts/${workoutId}/edit`);
        }}
      />

      <Prompt
        visible={renaming != null}
        title="Renommer la séance"
        label="Nom"
        initialValue={renaming?.name ?? ''}
        onCancel={() => setRenaming(null)}
        onConfirm={(name) => {
          if (renaming) updateWorkout(renaming.id, { name });
          setRenaming(null);
        }}
      />

      <Prompt
        visible={restEditing != null}
        title="Repos par défaut"
        message="En secondes. Chaque exercice ou série peut le remplacer."
        label="Secondes"
        initialValue={restEditing?.value ?? ''}
        onCancel={() => setRestEditing(null)}
        onConfirm={(value) => {
          const seconds = Number.parseInt(value, 10);
          if (restEditing && Number.isFinite(seconds) && seconds >= 0) {
            updateWorkout(restEditing.id, { defaultRestSec: seconds });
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
  warn: { color: Colors.warn, fontSize: 13 },
});
