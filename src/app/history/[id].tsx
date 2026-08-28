import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { deleteSession, getSession, getSessionSets } from '@/db/queries/sessions';
import { epley1RM } from '@/db/queries/stats';
import { Body, Button, Caption, Card, Divider, EmptyState, Row, Screen, Subtitle } from '@/ui';

export default function SessionDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);

  const session = getSession(sessionId);
  const sets = getSessionSets(sessionId);

  if (!session) {
    return (
      <Screen>
        <EmptyState title="Séance introuvable" message="Elle a peut-être été supprimée." />
      </Screen>
    );
  }

  // Group consecutive sets by exercise, the way they were actually performed.
  const groups: { name: string; sets: typeof sets }[] = [];
  for (const set of sets) {
    const last = groups.at(-1);
    if (last && last.name === set.exerciseName) last.sets.push(set);
    else groups.push({ name: set.exerciseName, sets: [set] });
  }

  const volume = sets.reduce((sum, s) => sum + (s.actualWeight ?? 0) * (s.actualReps ?? 0), 0);
  const best = sets.reduce(
    (max, s) => Math.max(max, epley1RM(s.actualWeight ?? 0, s.actualReps ?? 0)),
    0,
  );

  return (
    <Screen>
      <Stack.Screen options={{ title: session.workoutName }} />

      <Card>
        <Row style={styles.spread}>
          <View>
            <Caption>SÉRIES</Caption>
            <Subtitle>{sets.length}</Subtitle>
          </View>
          <View>
            <Caption>VOLUME</Caption>
            <Subtitle>{Math.round(volume)} kg</Subtitle>
          </View>
          <View>
            <Caption>MEILLEUR 1RM EST.</Caption>
            <Subtitle>{Math.round(best)} kg</Subtitle>
          </View>
        </Row>
      </Card>

      {groups.map((group, index) => (
        <Card key={`${group.name}-${index}`}>
          <Subtitle>{group.name}</Subtitle>
          <Divider />
          {group.sets.map((set, setIndex) => (
            <Row key={set.id} style={styles.setRow}>
              <Caption style={styles.setNumber}>#{setIndex + 1}</Caption>
              <Body style={styles.flex}>
                {set.actualReps ?? '—'} reps
                {set.actualWeight != null ? ` × ${set.actualWeight} kg` : ''}
              </Body>
              {set.rpe != null ? <Caption>RPE {set.rpe}</Caption> : null}
              {set.kind !== 'work' ? (
                <Caption style={{ color: set.kind === 'warmup' ? Colors.warn : Colors.danger }}>
                  {set.kind === 'warmup' ? 'échauff.' : 'échec'}
                </Caption>
              ) : null}
            </Row>
          ))}
        </Card>
      ))}

      <Button
        label="Supprimer cette séance"
        variant="danger"
        onPress={() =>
          Alert.alert('Supprimer cette séance ?', 'Cette action est définitive.', [
            { text: 'Annuler', style: 'cancel' },
            {
              text: 'Supprimer',
              style: 'destructive',
              onPress: () => {
                deleteSession(sessionId);
                router.back();
              },
            },
          ])
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  spread: { justifyContent: 'space-between' },
  setRow: { paddingVertical: Spacing.xs },
  setNumber: { width: 28 },
  flex: { flex: 1 },
});
