import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, Text } from 'react-native';
import { Press } from '@/components/ui/Press';
import { copy } from '@/constants/copy';
import { color, navType, radius } from '@/theme';

type Props = { label: string; icon: LucideIcon; disabled: boolean; onPress: () => void };

export function NoteTile({ label, icon: Icon, disabled, onPress }: Props) {
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      accessibilityHint={disabled ? copy.nav.chooseFirst : undefined}
      style={[styles.tile, disabled && styles.disabled]}
    >
      <Icon size={28} strokeWidth={2} color={disabled ? color.navText : color.brand500} />
      <Text style={[styles.label, disabled && styles.labelDisabled]} numberOfLines={2} maxFontSizeMultiplier={1.3}>{label}</Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1, minHeight: 96, paddingVertical: 9, paddingHorizontal: 4, gap: 4, borderRadius: radius.md, borderWidth: 1,
    borderColor: color.navTile, backgroundColor: color.navTile, alignItems: 'center', justifyContent: 'center',
  },
  disabled: { backgroundColor: 'transparent' },
  label: { ...navType.tile, color: color.navActive, textAlign: 'center' },
  labelDisabled: { color: color.navText },
});
