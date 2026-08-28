import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Colors, MuscleGroupColors, MuscleGroups, Spacing, type MuscleGroup } from '@/constants/theme';
import { exercisesQuery } from '@/db/queries/exercises';
import type { Exercise } from '@/db/schema';
import { Body, Caption, Card, Chip, EmptyState, Field, Row } from '@/ui';

/** Searchable, filterable exercise list shared by the library and the picker. */
export function ExerciseBrowser({
  onSelect,
  onLongPress,
  footer,
}: {
  onSelect: (exercise: Exercise) => void;
  onLongPress?: (exercise: Exercise) => void;
  footer?: React.ReactNode;
}) {
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState<MuscleGroup | null>(null);

  const { data: exercises } = useLiveQuery(exercisesQuery(search, group), [search, group]);

  return (
    <View style={styles.container}>
      <Field value={search} onChangeText={setSearch} placeholder="Rechercher un exercice" />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        <Chip label="Tous" selected={group === null} onPress={() => setGroup(null)} />
        {MuscleGroups.map((muscle) => (
          <Chip
            key={muscle}
            label={muscle}
            color={MuscleGroupColors[muscle]}
            selected={group === muscle}
            onPress={() => setGroup(group === muscle ? null : muscle)}
          />
        ))}
      </ScrollView>

      {footer}

      {exercises.length === 0 ? (
        <EmptyState
          title="Aucun résultat"
          message="Modifiez la recherche ou créez un exercice personnalisé."
        />
      ) : (
        <View style={styles.list}>
          {exercises.map((exercise) => (
            <Card
              key={exercise.id}
              onPress={() => onSelect(exercise)}
              onLongPress={onLongPress ? () => onLongPress(exercise) : undefined}
              style={styles.item}>
              <Row style={styles.itemRow}>
                <View
                  style={[
                    styles.dot,
                    {
                      backgroundColor:
                        MuscleGroupColors[exercise.muscleGroup as MuscleGroup] ?? Colors.textFaint,
                    },
                  ]}
                />
                <View style={styles.flex}>
                  <Body>{exercise.name}</Body>
                  <Caption>
                    {exercise.muscleGroup} · {exercise.equipment}
                    {exercise.isCustom ? ' · perso' : ''}
                  </Caption>
                </View>
              </Row>
            </Card>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.md },
  filters: { gap: Spacing.sm, paddingVertical: Spacing.xs },
  list: { gap: Spacing.sm },
  item: { paddingVertical: Spacing.md },
  itemRow: { gap: Spacing.md },
  flex: { flex: 1 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
