import type { ReactNode } from 'react';
import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import { Check } from '@/components/icons';
import { color, radius, space, tap, type } from '@/theme';
import { AppText } from './AppText';
import { Press } from './Press';

type FieldProps = TextInputProps & { label: string; prefix?: string; help?: string; error?: string; end?: ReactNode; children?: ReactNode };

// A labelled text field. `end` sits beside the label.
export function Field({ label, prefix, help, error, end, children, ...input }: FieldProps) {
  return (
    <View style={styles.gap}>
      <View style={styles.label}>
        <AppText variant="bodyStrong" style={styles.flex}>{label}</AppText>
        {end ? <View style={styles.end}>{end}</View> : null}
      </View>
      {prefix ? <AppText>{prefix}</AppText> : null}
      <TextInput
        autoCorrect={false}
        {...input}
        accessibilityLabel={prefix ? `${label}. ${prefix}` : label}
        accessibilityHint={error ?? help}
        style={[styles.input, !!error && styles.inputError]}
      />
      {error ? <FieldError text={error} /> : null}
      {help ? <AppText tone="muted">{help}</AppText> : null}
      {children}
    </View>
  );
}

export const FieldError = ({ text }: { text: string }) =>
  <AppText tone="critical" accessibilityLiveRegion="polite">{text}</AppText>;

export function CheckRow({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label} style={styles.check}>
      <View style={[styles.box, on && styles.boxOn]}>
        {on ? <Check size={24} strokeWidth={3} color={color.onDark} /> : null}
      </View>
      <AppText style={styles.flex}>{label}</AppText>
    </Press>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: space.sm },
  label: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  end: { marginVertical: -space.md }, // keeps its 48 high press area without pushing the field down
  input: {
    ...type.body, lineHeight: undefined, minHeight: 52, paddingHorizontal: space.lg, borderRadius: radius.sm, borderWidth: 1,
    borderColor: color.field, backgroundColor: color.surface, color: color.ink,
  },
  inputError: { borderColor: color.critical },
  check: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: tap.primary },
  box: {
    width: 32, height: 32, borderRadius: 8, borderWidth: 2, borderColor: color.primary, backgroundColor: color.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  boxOn: { backgroundColor: color.primary },
});
