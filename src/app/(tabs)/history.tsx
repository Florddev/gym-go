import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { sessionHistoryQuery } from '@/db/queries/sessions';
import { Caption, Card, EmptyState, Row, Screen, Subtitle, Title } from '@/ui';

function formatDate(date: Date | null) {
  if (!date) return '';
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function durationMinutes(start: Date | null, end: Date | null) {
  if (!start || !end) return null;
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / 60000));
}

export default function HistoryScreen() {
  const router = useRouter();
  const { data: sessions } = useLiveQuery(sessionHistoryQuery());

  const totalVolume = sessions.reduce((sum, s) => sum + (s.volume ?? 0), 0);

  return (
    <Screen>
      <Title>Historique</Title>

      {sessions.length === 0 ? (
        <EmptyState
          title="Aucune séance enregistrée"
          message="Vos séances terminées apparaîtront ici avec le volume et les records."
        />
      ) : (
        <View style={styles.list}>
          <Card>
            <Row style={styles.spread}>
              <View>
                <Caption>SÉANCES</Caption>
                <Subtitle>{sessions.length}</Subtitle>
              </View>
              <View>
                <Caption>VOLUME TOTAL</Caption>
                <Subtitle>{Math.round(totalVolume).toLocaleString('fr-FR')} kg</Subtitle>
              </View>
            </Row>
          </Card>

          {sessions.map((session) => {
            const minutes = durationMinutes(session.startedAt, session.endedAt);
            return (
              <Card key={session.id} onPress={() => router.push(`/history/${session.id}`)}>
                <Row style={styles.spread}>
                  <View style={styles.flex}>
                    <Subtitle>{session.workoutName}</Subtitle>
                    <Caption>
                      {session.programName ? `${session.programName} · ` : ''}
                      {formatDate(session.startedAt)}
                    </Caption>
                  </View>
                  {session.status === 'aborted' ? (
                    <Caption style={{ color: Colors.warn }}>abandonnée</Caption>
                  ) : null}
                </Row>
                <Caption>
                  {session.setCount} séries · {Math.round(session.volume ?? 0)} kg
                  {minutes ? ` · ${minutes} min` : ''}
                </Caption>
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.md },
  spread: { justifyContent: 'space-between' },
  flex: { flex: 1 },
});
