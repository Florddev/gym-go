import { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, FontSize, HitSize, Radius, Spacing } from '@/constants/theme';

export function Screen({
  children,
  scroll = true,
  background = Colors.bg,
  padded = true,
}: {
  children: ReactNode;
  scroll?: boolean;
  background?: string;
  padded?: boolean;
}) {
  const content = padded ? <View style={styles.screenPad}>{children}</View> : children;
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: background }]} edges={['top', 'bottom']}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

export function Title({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}

export function Subtitle({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.subtitle, style]}>{children}</Text>;
}

export function Body({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.body, style]}>{children}</Text>;
}

export function Caption({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.caption, style]}>{children}</Text>;
}

export function Card({
  children,
  onPress,
  onLongPress,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  if (!onPress && !onLongPress) return <View style={[styles.card, style]}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed, style]}>
      {children}
    </Pressable>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'rest';

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = buttonPalettes[variant];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: palette.bg, borderColor: palette.border },
        pressed && styles.buttonPressed,
        (disabled || loading) && styles.buttonDisabled,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <Text style={[styles.buttonLabel, { color: palette.fg }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const buttonPalettes: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
  primary: { bg: Colors.accent, fg: Colors.onAccent, border: Colors.accent },
  rest: { bg: Colors.rest, fg: Colors.onRest, border: Colors.rest },
  secondary: { bg: Colors.surfaceAlt, fg: Colors.text, border: Colors.border },
  ghost: { bg: 'transparent', fg: Colors.textMuted, border: 'transparent' },
  danger: { bg: 'transparent', fg: Colors.danger, border: Colors.danger },
};

/**
 * Big +/- control. Typing a number mid-set with chalky hands is not realistic,
 * so every numeric input in the session flow is a stepper first.
 */
export function Stepper({
  value,
  onChange,
  step = 1,
  min = 0,
  max = 9999,
  suffix,
  decimals = 0,
}: {
  value: number;
  onChange: (value: number) => void;
  step?: number;
  min?: number;
  max?: number;
  suffix?: string;
  decimals?: number;
}) {
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  return (
    <View style={styles.stepper}>
      <Pressable
        accessibilityLabel="Diminuer"
        onPress={() => onChange(clamp(Number((value - step).toFixed(decimals))))}
        style={({ pressed }) => [styles.stepperButton, pressed && styles.buttonPressed]}>
        <Text style={styles.stepperSign}>−</Text>
      </Pressable>
      <View style={styles.stepperValue}>
        <Text style={styles.stepperNumber}>
          {value.toFixed(decimals)}
          {suffix ? <Text style={styles.stepperSuffix}> {suffix}</Text> : null}
        </Text>
      </View>
      <Pressable
        accessibilityLabel="Augmenter"
        onPress={() => onChange(clamp(Number((value + step).toFixed(decimals))))}
        style={({ pressed }) => [styles.stepperButton, pressed && styles.buttonPressed]}>
        <Text style={styles.stepperSign}>+</Text>
      </Pressable>
    </View>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  autoFocus,
  multiline,
}: {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric';
  autoFocus?: boolean;
  multiline?: boolean;
}) {
  return (
    <View style={styles.fieldWrap}>
      {label ? <Caption style={styles.fieldLabel}>{label}</Caption> : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Colors.textFaint}
        keyboardType={keyboardType}
        autoFocus={autoFocus}
        multiline={multiline}
        style={[styles.field, multiline && styles.fieldMultiline]}
      />
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  color,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  color?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && { backgroundColor: color ?? Colors.accent, borderColor: color ?? Colors.accent },
        pressed && styles.buttonPressed,
      ]}>
      <Text style={[styles.chipLabel, selected && { color: Colors.onAccent, fontWeight: '700' }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <Title style={styles.emptyTitle}>{title}</Title>
      <Body style={styles.emptyMessage}>{message}</Body>
      {action}
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

export function Divider() {
  return <View style={styles.divider} />;
}

/** Small square control used for reordering and inline actions. */
export function IconButton({
  glyph,
  onPress,
  label,
  tone = 'default',
  disabled,
}: {
  glyph: string;
  onPress: () => void;
  label: string;
  tone?: 'default' | 'danger';
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        pressed && styles.buttonPressed,
        disabled && styles.buttonDisabled,
      ]}>
      <Text style={[styles.iconGlyph, tone === 'danger' && { color: Colors.danger }]}>{glyph}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  screenPad: { padding: Spacing.lg, gap: Spacing.md },
  scrollContent: { paddingBottom: Spacing.xxxl },

  title: { color: Colors.text, fontSize: FontSize.heading, fontWeight: '800' },
  subtitle: { color: Colors.text, fontSize: FontSize.title, fontWeight: '700' },
  body: { color: Colors.text, fontSize: FontSize.body },
  caption: { color: Colors.textMuted, fontSize: FontSize.caption },

  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  cardPressed: { opacity: 0.75 },

  button: {
    minHeight: HitSize,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  buttonPressed: { opacity: 0.7 },
  buttonDisabled: { opacity: 0.4 },
  buttonLabel: { fontSize: FontSize.body, fontWeight: '700' },

  stepper: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  stepperButton: {
    width: HitSize,
    height: HitSize,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperSign: { color: Colors.text, fontSize: 28, fontWeight: '700', lineHeight: 32 },
  stepperValue: { flex: 1, alignItems: 'center' },
  stepperNumber: { color: Colors.text, fontSize: FontSize.display, fontWeight: '800' },
  stepperSuffix: { color: Colors.textMuted, fontSize: FontSize.body, fontWeight: '600' },

  fieldWrap: { gap: Spacing.xs },
  fieldLabel: { textTransform: 'uppercase', letterSpacing: 1 },
  field: {
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    color: Colors.text,
    fontSize: FontSize.body,
    minHeight: HitSize,
    paddingHorizontal: Spacing.md,
  },
  fieldMultiline: { minHeight: 96, paddingTop: Spacing.md, textAlignVertical: 'top' },

  chip: {
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceAlt,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  chipLabel: { color: Colors.textMuted, fontSize: FontSize.small, fontWeight: '600' },

  empty: { alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.xxxl },
  emptyTitle: { textAlign: 'center' },
  emptyMessage: { color: Colors.textMuted, textAlign: 'center' },

  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  divider: { height: 1, backgroundColor: Colors.border, marginVertical: Spacing.sm },

  iconButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconGlyph: { color: Colors.text, fontSize: 18, fontWeight: '700' },
});
