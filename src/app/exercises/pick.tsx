import { useLocalSearchParams, useRouter } from 'expo-router';

import { ExerciseBrowser } from '@/components/exercise-browser';
import { addExerciseToWorkout } from '@/db/queries/programs';
import { Body, Screen } from '@/ui';

export default function PickExerciseScreen() {
  const router = useRouter();
  const { workoutId } = useLocalSearchParams<{ workoutId: string }>();
  const id = Number(workoutId);

  return (
    <Screen>
      <Body>Touchez un exercice pour l’ajouter à la séance.</Body>
      <ExerciseBrowser
        onSelect={(exercise) => {
          addExerciseToWorkout(id, exercise.id);
          router.back();
        }}
      />
    </Screen>
  );
}
