import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import type { Session } from '@/db/schema';

import { Colors, Spacing } from '@/constants/theme';
import {
  createProgram,
  deleteProgram,
  duplicateProgram,
  programsWithCountsQuery,
} from '@/db/queries/programs';
import { getActiveSession } from '@/db/queries/sessions';
import { Body, Button, Caption, Card, EmptyState, Row, Screen, Subtitle, Title } from '@/ui';
import { Prompt } from '@/ui/prompt';

export default function ProgramsScreen() {
  const router = useRouter();
  const { data: programs } = useLiveQuery(programsWithCountsQuery());
  const [creating, setCreating] = useState(false);
  const [active, setActive] = useState<Session | undefined>();

  // An interrupted session is the first thing to surface when coming back.
  useFocusEffect(
    useCallback(() => {
      setActive(getActiveSession());
    }, []),
  );

  return (
    <Screen>
      <Title>Mes programmes</Title>

      {active ? (
        <Card style={styles.resume}>
          <Caption style={{ color: Colors.warn }}>SÉANCE INTERROMPUE</Caption>
          <Subtitle>{active.workoutName}</Subtitle>
          <Body style={styles.muted}>
            Reprise à la série exacte où vous vous êtes arrêté.
          </Body>
          <Row>
            <Button
              label="Reprendre"
              onPress={() => router.push(`/session/${active.workoutId}?resume=1`)}
              style={{ flex: 1 }}
            />
          </Row>
        </Card>
      ) : null}

      {programs.length === 0 ? (
        <EmptyState
          title="Aucun programme"
          message="Créez un programme, ajoutez-y des séances, puis lancez le mode séance."
          action={<Button label="Créer un programme" onPress={() => setCreating(true)} />}
        />
      ) : (
        <View style={styles.list}>
          {programs.map((program) => (
            <Card
              key={program.id}
              onPress={() => router.push(`/programs/${program.id}`)}
              onLongPress={() =>
                Alert.alert(program.name, undefined, [
                  { text: 'Dupliquer', onPress: () => duplicateProgram(program.id) },
                  {
                    text: 'Supprimer',
                    style: 'destructive',
                    onPress: () =>
                      Alert.alert(
                        'Supprimer ce programme ?',
                        'Ses séances et exercices seront supprimés. L’historique des séances déjà réalisées est conservé.',
                        [
                          { text: 'Annuler', style: 'cancel' },
                          {
                            text: 'Supprimer',
                            style: 'destructive',
                            onPress: () => deleteProgram(program.id),
                          },
                        ],
                      ),
                  },
                  { text: 'Annuler', style: 'cancel' },
                ])
              }>
              <Subtitle>{program.name}</Subtitle>
              {program.description ? <Body style={styles.muted}>{program.description}</Body> : null}
              <Row>
                <Caption>
                  {program.workoutCount} séance{program.workoutCount > 1 ? 's' : ''}
                </Caption>
                <Caption style={{ color: program.lockEnabled ? Colors.accent : Colors.textFaint }}>
                  {program.lockEnabled ? '• verrouillage actif' : '• sans verrouillage'}
                </Caption>
              </Row>
            </Card>
          ))}

          <Button label="Nouveau programme" variant="secondary" onPress={() => setCreating(true)} />
        </View>
      )}

      <Button
        label="Bibliothèque d’exercices"
        variant="ghost"
        onPress={() => router.push('/exercises')}
      />

      <Prompt
        visible={creating}
        title="Nouveau programme"
        label="Nom"
        confirmLabel="Créer"
        onCancel={() => setCreating(false)}
        onConfirm={(name) => {
          const id = createProgram(name);
          setCreating(false);
          router.push(`/programs/${id}`);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.md },
  muted: { color: Colors.textMuted },
  resume: { borderColor: Colors.warn },
});
