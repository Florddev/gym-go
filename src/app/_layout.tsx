import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';

import migrations from '../../drizzle/migrations';
import { Colors, Spacing } from '@/constants/theme';
import { db } from '@/db/client';
import { seedExerciseLibrary } from '@/db/seed';
import { Body, Title } from '@/ui';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { success, error } = useMigrations(db, migrations);
  const seeded = useRef(false);

  useEffect(() => {
    if (!success || seeded.current) return;
    seeded.current = true;
    // The bundled library must exist before any program can be built.
    seedExerciseLibrary();
    void SplashScreen.hideAsync();
  }, [success]);

  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.bg, padding: Spacing.xl, justifyContent: 'center', gap: Spacing.md }}>
        <Title>Base de données indisponible</Title>
        <Body style={{ color: Colors.textMuted }}>{error.message}</Body>
      </View>
    );
  }

  if (!success) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={Colors.accent} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: Colors.bg },
          headerTintColor: Colors.text,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: Colors.bg },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="programs/[id]" options={{ title: 'Programme' }} />
        <Stack.Screen name="workouts/[id]/edit" options={{ title: 'Séance' }} />
        <Stack.Screen name="exercises/index" options={{ title: 'Exercices' }} />
        <Stack.Screen name="exercises/pick" options={{ title: 'Ajouter un exercice', presentation: 'modal' }} />
        <Stack.Screen name="history/[id]" options={{ title: 'Séance passée' }} />
        <Stack.Screen name="onboarding/permissions" options={{ title: 'Autorisations' }} />
        <Stack.Screen
          name="session/[workoutId]"
          options={{
            headerShown: false,
            // No swipe-back out of a locked session.
            gestureEnabled: false,
            animation: 'fade',
          }}
        />
      </Stack>
    </>
  );
}
