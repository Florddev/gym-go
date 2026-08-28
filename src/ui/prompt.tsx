import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';

import { Body, Button, Field, Subtitle } from './index';

/** Single-field prompt — used for "new program", "rename workout" and friends. */
export function Prompt({
  visible,
  title,
  message,
  label,
  initialValue = '',
  confirmLabel = 'Valider',
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message?: string;
  label?: string;
  initialValue?: string;
  confirmLabel?: string;
  onConfirm: (value: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initialValue);
  const [wasVisible, setWasVisible] = useState(visible);

  // Reset the field each time the prompt opens, adjusting state during render
  // rather than in an effect (no cascading re-render).
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setValue(initialValue);
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            <Subtitle>{title}</Subtitle>
            {message ? <Body style={styles.message}>{message}</Body> : null}
            <Field label={label} value={value} onChangeText={setValue} autoFocus />
            <View style={styles.actions}>
              <Button label="Annuler" variant="ghost" onPress={onCancel} style={styles.action} />
              <Button
                label={confirmLabel}
                onPress={() => value.trim() && onConfirm(value.trim())}
                disabled={!value.trim()}
                style={styles.action}
              />
            </View>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#000000CC',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  message: { color: Colors.textMuted },
  actions: { flexDirection: 'row', gap: Spacing.sm },
  action: { flex: 1 },
});
