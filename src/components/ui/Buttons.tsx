import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { color, radius, space, tap } from '@/theme';
import { AppText } from './AppText';
import { Press } from './Press';

type Props = {
  label: string; onPress: () => void; disabled?: boolean; icon?: LucideIcon; a11yLabel?: string;
  height?: number; style?: StyleProp<ViewStyle>; selected?: boolean;
};

export function PrimaryButton({ label, onPress, disabled = false, icon: Icon, a11yLabel, height = tap.primary, style, selected }: Props) {
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={a11yLabel ?? label}
      accessibilityState={{ disabled, selected }}
      style={[styles.base, styles.primary, disabled && styles.disabled, { minHeight: height }, style]}
      pressedStyle={styles.primaryPressed}
    >
      {Icon ? <Icon size={24} strokeWidth={2} color={disabled ? color.muted : color.onDark} /> : null}
      <AppText variant="bodyStrong" tone={disabled ? 'muted' : 'onDark'} style={styles.label}>{label}</AppText>
    </Press>
  );
}

export function SecondaryButton({ label, onPress, disabled = false, icon: Icon, a11yLabel, height = tap.primary, style, selected }: Props) {
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={a11yLabel ?? label}
      accessibilityState={{ disabled, selected }}
      style={[styles.base, styles.secondary, disabled && styles.secondaryDisabled, { minHeight: height }, style]}
      pressedStyle={styles.secondaryPressed}
    >
      {Icon ? <Icon size={24} strokeWidth={2} color={disabled ? color.muted : color.slate600} /> : null}
      <AppText variant="bodyStrong" tone={disabled ? 'muted' : 'slate600'} style={styles.label}>{label}</AppText>
    </Press>
  );
}

export function TextButton({ label, onPress, a11yLabel, style, tone = 'brand700' }: Props & { tone?: keyof typeof color }) {
  return (
    <Press onPress={onPress} accessibilityLabel={a11yLabel ?? label} style={[styles.text, style]}>
      <AppText variant="bodyStrong" tone={tone}>{label}</AppText>
    </Press>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm,
    borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: space.sm,
  },
  label: { textAlign: 'center', flexShrink: 1 },
  primary: { backgroundColor: color.slate600 },
  primaryPressed: { backgroundColor: color.slate700 },
  disabled: { backgroundColor: color.border },
  secondary: { backgroundColor: color.surface, borderWidth: 1.5, borderColor: color.slate600 },
  secondaryDisabled: { borderColor: color.border },
  secondaryPressed: { backgroundColor: color.brand50 },
  text: { minHeight: tap.min, minWidth: tap.min, justifyContent: 'center', alignItems: 'center', paddingHorizontal: space.xs },
});
