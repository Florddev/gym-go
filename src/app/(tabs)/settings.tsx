import { useRouter } from 'expo-router';
import { StyleSheet, Switch, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { isKioskSupported } from '@/modules/gym-kiosk';
import { useSessionStore, type SessionSettings } from '@/session/store';
import { Body, Button, Caption, Card, Divider, Row, Screen, Subtitle, Title } from '@/ui';

const TOGGLES: { key: keyof SessionSettings; title: string; description: string }[] = [
  {
    key: 'floatingCountdown',
    title: 'Bulle de décompte',
    description:
      'Affiche le temps de repos par-dessus les autres apps. C’est ce qui empêche un repos de 90 s de durer six minutes.',
  },
  {
    key: 'doNotDisturb',
    title: 'Ne pas déranger',
    description: 'Active le mode Ne pas déranger pendant toute la séance, puis le désactive.',
  },
  {
    key: 'voiceCues',
    title: 'Annonces vocales',
    description: 'Annonce l’exercice et les répétitions à la reprise, sans regarder l’écran.',
  },
  {
    key: 'haptics',
    title: 'Vibrations',
    description: 'Vibre au début d’une série, au début du repos et 10 s avant la reprise.',
  },
];

export default function SettingsScreen() {
  const router = useRouter();
  const settings = useSessionStore((s) => s.settings);
  const setSettings = useSessionStore((s) => s.setSettings);

  return (
    <Screen>
      <Title>Réglages</Title>

      <Card>
        <Subtitle>Séance</Subtitle>
        <Divider />
        {TOGGLES.map((toggle) => (
          <View key={toggle.key} style={styles.toggle}>
            <Row style={styles.spread}>
              <Body style={styles.flex}>{toggle.title}</Body>
              <Switch
                value={settings[toggle.key]}
                onValueChange={(value) => setSettings({ [toggle.key]: value })}
                trackColor={{ true: Colors.accent, false: Colors.border }}
                thumbColor={Colors.text}
              />
            </Row>
            <Caption>{toggle.description}</Caption>
          </View>
        ))}
      </Card>

      <Card>
        <Subtitle>Verrouillage</Subtitle>
        <Body style={styles.muted}>
          Le verrouillage s’active programme par programme. Il utilise l’épinglage d’écran
          d’Android : vous pouvez toujours en sortir en maintenant Retour + Aperçu.
        </Body>
        <Button
          label="Vérifier les autorisations"
          variant="secondary"
          onPress={() => router.push('/onboarding/permissions')}
        />
        {!isKioskSupported ? (
          <Caption style={{ color: Colors.warn }}>
            Plateforme non Android : la séance fonctionnera sans verrouillage.
          </Caption>
        ) : null}
      </Card>

      <Card>
        <Subtitle>Données</Subtitle>
        <Body style={styles.muted}>
          Tout est stocké localement sur l’appareil. Aucun compte, aucune synchronisation.
        </Body>
        <Button
          label="Bibliothèque d’exercices"
          variant="secondary"
          onPress={() => router.push('/exercises')}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  toggle: { gap: Spacing.xs, paddingVertical: Spacing.sm },
  spread: { justifyContent: 'space-between' },
  flex: { flex: 1 },
  muted: { color: Colors.textMuted },
});
