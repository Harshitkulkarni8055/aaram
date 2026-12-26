import { ArrowRight, type LucideIcon } from '@/components/icons';
import { StyleSheet, type StyleProp, View, type ViewStyle } from 'react-native';
import { color, radius, space, tap } from '@/theme';
import { AppText } from './AppText';
import { Press } from './Press';

type Props = {
  label: string; onPress: () => void; disabled?: boolean; icon?: LucideIcon; a11yLabel?: string;
  height?: number; style?: StyleProp<ViewStyle>; selected?: boolean; arrow?: boolean;
};

export function PrimaryButton({ label, onPress, disabled = false, arrow = false, icon: Icon, a11yLabel, height = tap.primary, style, selected }: Props) {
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
      <AppText variant="bodyStrong" tone={disabled ? 'muted' : 'onDark'} style={[styles.label, arrow && styles.lead]}>{label}</AppText>
      {arrow ? <View style={styles.arrow}><ArrowRight size={20} strokeWidth={2.5} color={color.ink} /></View> : null}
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
      {Icon ? <Icon size={24} strokeWidth={2} color={disabled ? color.muted : color.primary} /> : null}
      <AppText variant="bodyStrong" tone={disabled ? 'muted' : 'primary'} style={styles.label}>{label}</AppText>
    </Press>
  );
}

export function TextButton({ label, onPress, a11yLabel, style, tone = 'primary', small = false }: Props & { tone?: keyof typeof color; small?: boolean }) {
  return (
    <Press onPress={onPress} accessibilityLabel={a11yLabel ?? label} style={[styles.text, style]}>
      <AppText variant={small ? 'caption' : 'bodyStrong'} tone={tone}>{label}</AppText>
    </Press>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm,
    borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: space.sm,
  },
  label: { textAlign: 'center', flexShrink: 1 },
  lead: { flex: 1, textAlign: 'left', paddingLeft: space.sm },
  arrow: { width: 40, height: 40, marginRight: -space.sm, borderRadius: radius.pill, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: color.primary },
  primaryPressed: { backgroundColor: color.primaryPressed },
  disabled: { backgroundColor: color.border },
  secondary: { backgroundColor: color.surface, borderWidth: 1.5, borderColor: color.primary },
  secondaryDisabled: { borderColor: color.border },
  secondaryPressed: { backgroundColor: color.soft },
  text: { minHeight: tap.min, minWidth: tap.min, justifyContent: 'center', alignItems: 'center', paddingHorizontal: space.xs },
});
