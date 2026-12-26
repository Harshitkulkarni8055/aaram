import type { LucideIcon } from '@/components/icons';
import { StyleSheet, Text } from 'react-native';
import { Press } from '@/components/ui/Press';
import { color, navType, radius } from '@/theme';

type Props = { label: string; icon: LucideIcon; main?: boolean; onPress: () => void };

export function NoteTile({ label, icon: Icon, main = false, onPress }: Props) {
  return (
    <Press
      onPress={onPress}
      scaleTo="circle"
      accessibilityLabel={label}
      style={[styles.tile, main && styles.main]}
      pressedStyle={main ? styles.mainPressed : styles.pressed}
    >
      <Icon size={26} strokeWidth={2} color={main ? color.ink : color.accent} />
      <Text style={[styles.label, main && styles.mainLabel]} numberOfLines={2} maxFontSizeMultiplier={1.2}>{label}</Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1, minHeight: 88, paddingVertical: 10, paddingHorizontal: 4, gap: 4, borderRadius: radius.md,
    backgroundColor: color.navTile, alignItems: 'center', justifyContent: 'center',
  },
  pressed: { backgroundColor: color.navPressed },
  main: { backgroundColor: color.accent },
  mainPressed: { backgroundColor: color.accentPressed },
  label: { ...navType.name, color: color.navActive, textAlign: 'center' },
  mainLabel: { color: color.ink },
});
