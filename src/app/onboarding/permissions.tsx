import { useCallback, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { Colors, Spacing } from '@/constants/theme';
import GymKiosk, { isKioskSupported, type PermissionKind, type PermissionStatus } from '@/modules/gym-kiosk';
import { Body, Button, Caption, Card, Row, Screen, Subtitle, Title } from '@/ui';

type Entry = {
  key: keyof PermissionStatus;
  kind: PermissionKind;
  title: string;
  why: string;
  fallback: string;
  critical: boolean;
};

/**
 * Four unusual permissions. Each one is explained in terms of what breaks without
 * it — a permission screen that just lists names gets denied.
 */
const ENTRIES: Entry[] = [
  {
    key: 'notifications',
    kind: 'notifications',
    title: 'Notifications',
    why: 'Affiche le décompte du repos et l’alerte de reprise.',
    fallback: 'Sans elles, le repos n’est visible que dans l’app.',
    critical: true,
  },
  {
    key: 'fullScreenIntent',
    kind: 'fullScreenIntent',
    title: 'Alerte plein écran',
    why: 'Permet à l’app de revenir d’elle-même à la fin du repos, comme un réveil.',
    fallback: 'Sans elle, il faudra toucher la notification pour revenir.',
    critical: true,
  },
  {
    key: 'exactAlarm',
    kind: 'exactAlarm',
    title: 'Alarmes précises',
    why: 'Garantit que la fin du repos tombe à la seconde, même en veille profonde.',
    fallback: 'Sans elle, la reprise peut être retardée de quelques minutes.',
    critical: true,
  },
  {
    key: 'overlay',
    kind: 'overlay',
    title: 'Affichage par-dessus les autres apps',
    why: 'Affiche la bulle de décompte pendant que vous utilisez le téléphone.',
    fallback: 'Sans elle, pas de bulle flottante (le reste fonctionne).',
    critical: false,
  },
  {
    key: 'dnd',
    kind: 'dnd',
    title: 'Ne pas déranger',
    why: 'Coupe les notifications pendant toute la séance.',
    fallback: 'Sans elle, vos notifications habituelles continueront d’arriver.',
    critical: false,
  },
];

export default function PermissionsScreen() {
  const [status, setStatus] = useState<PermissionStatus | null>(null);

  const refresh = useCallback(() => {
    if (!isKioskSupported) return;
    setStatus(GymKiosk.getPermissionStatus());
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
      // Settings are granted in another app, so re-check on return.
      const subscription = AppState.addEventListener('change', (s) => s === 'active' && refresh());
      return () => subscription.remove();
    }, [refresh]),
  );

  if (!isKioskSupported) {
    return (
      <Screen>
        <Title>Android uniquement</Title>
        <Body style={styles.muted}>
          Le verrouillage de séance repose sur des API Android. Sur cette plateforme, la séance
          fonctionne sans verrouillage.
        </Body>
      </Screen>
    );
  }

  return (
    <Screen>
      <Title>Autorisations</Title>
      <Body style={styles.muted}>
        Chacune est facultative : l’app reste utilisable si vous en refusez une, avec le mode
        dégradé indiqué.
      </Body>

      <View style={styles.list}>
        {ENTRIES.map((entry) => {
          const granted = status?.[entry.key] ?? false;
          return (
            <Card key={entry.key}>
              <Row style={styles.spread}>
                <Subtitle style={styles.flex}>{entry.title}</Subtitle>
                <Caption style={{ color: granted ? Colors.accent : Colors.warn }}>
                  {granted ? 'ACCORDÉE' : entry.critical ? 'REQUISE' : 'OPTIONNELLE'}
                </Caption>
              </Row>
              <Body style={styles.muted}>{entry.why}</Body>
              {!granted ? <Caption style={{ color: Colors.warn }}>{entry.fallback}</Caption> : null}
              {!granted ? (
                <Button
                  label="Ouvrir les réglages"
                  variant="secondary"
                  onPress={() => GymKiosk.openPermissionSettings(entry.kind)}
                />
              ) : null}
            </Card>
          );
        })}

        <Card>
          <Subtitle>Épinglage d’écran</Subtitle>
          <Body style={styles.muted}>
            Le verrouillage pendant les séries utilise l’épinglage d’écran d’Android. Il doit être
            activé une fois dans Paramètres → Sécurité → Épinglage d’écran.
          </Body>
          <Caption>
            Vous pourrez toujours en sortir en maintenant Retour + Aperçu — c’est votre sortie de
            secours.
          </Caption>
          <Button
            label="Ouvrir les réglages de sécurité"
            variant="secondary"
            onPress={() => GymKiosk.openPermissionSettings('screenPinning')}
          />
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.md },
  spread: { justifyContent: 'space-between' },
  flex: { flex: 1 },
  muted: { color: Colors.textMuted },
});
