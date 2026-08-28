import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { ExerciseBrowser } from '@/components/exercise-browser';
import { Equipments, MuscleGroups, Spacing, type Equipment, type MuscleGroup } from '@/constants/theme';
import { createCustomExercise, deleteExercise } from '@/db/queries/exercises';
import { Button, Caption, Chip, Field, Row, Screen, Subtitle } from '@/ui';

export default function ExerciseLibraryScreen() {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>('pectoraux');
  const [equipment, setEquipment] = useState<Equipment>('barre');

  const reset = () => {
    setName('');
    setMuscleGroup('pectoraux');
    setEquipment('barre');
    setCreating(false);
  };

  return (
    <Screen>
      <ExerciseBrowser
        onSelect={(exercise) =>
          Alert.alert(exercise.name, `${exercise.muscleGroup} · ${exercise.equipment}`)
        }
        onLongPress={(exercise) => {
          if (!exercise.isCustom) return;
          Alert.alert(exercise.name, 'Exercice personnalisé', [
            {
              text: 'Supprimer',
              style: 'destructive',
              onPress: () => {
                const result = deleteExercise(exercise.id);
                if (!result.ok) Alert.alert('Suppression impossible', result.reason);
              },
            },
            { text: 'Annuler', style: 'cancel' },
          ]);
        }}
        footer={
          creating ? (
            <View style={styles.form}>
              <Subtitle>Nouvel exercice</Subtitle>
              <Field label="Nom" value={name} onChangeText={setName} autoFocus />

              <Caption>GROUPE MUSCULAIRE</Caption>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {MuscleGroups.map((group) => (
                  <Chip
                    key={group}
                    label={group}
                    selected={muscleGroup === group}
                    onPress={() => setMuscleGroup(group)}
                  />
                ))}
              </ScrollView>

              <Caption>MATÉRIEL</Caption>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {Equipments.map((item) => (
                  <Chip
                    key={item}
                    label={item}
                    selected={equipment === item}
                    onPress={() => setEquipment(item)}
                  />
                ))}
              </ScrollView>

              <Row>
                <Button label="Annuler" variant="ghost" onPress={reset} style={styles.flex} />
                <Button
                  label="Créer"
                  disabled={!name.trim()}
                  style={styles.flex}
                  onPress={() => {
                    try {
                      createCustomExercise({ name, muscleGroup, equipment });
                      reset();
                    } catch {
                      Alert.alert('Nom déjà utilisé', 'Un exercice porte déjà ce nom.');
                    }
                  }}
                />
              </Row>
            </View>
          ) : (
            <Button
              label="Créer un exercice personnalisé"
              variant="secondary"
              onPress={() => setCreating(true)}
            />
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.sm },
  chips: { gap: Spacing.sm, paddingVertical: Spacing.xs },
  flex: { flex: 1 },
});
