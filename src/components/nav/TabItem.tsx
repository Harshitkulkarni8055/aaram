import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { color, motion, navType, radius } from '@/theme';

type Props = {
  label: string; a11yLabel: string; icon: LucideIcon; active: boolean; badge?: number; onPress: () => void;
};

export function TabItem({ label, a11yLabel, icon: Icon, active, badge = 0, onPress }: Props) {
  const tint = active ? color.navActive : color.navText;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={a11yLabel}
      style={styles.item}
    >
      {({ pressed }) => (
        <>
          {active ? (
            <Animated.View entering={FadeIn.duration(motion.fade.duration)} style={styles.capsule} />
          ) : pressed ? <View style={[styles.capsule, styles.pressed]} /> : null}
          <View>
            <Icon size={22} strokeWidth={2} color={tint} />
            {badge > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText} maxFontSizeMultiplier={1.15}>{badge > 9 ? '9+' : badge}</Text>
              </View>
            ) : null}
          </View>
          <Text style={[styles.label, { color: tint }]} maxFontSizeMultiplier={1.15} numberOfLines={2}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: { flex: 1, height: 64, paddingTop: 6, alignItems: 'center', gap: 2 },
  capsule: { ...StyleSheet.absoluteFill, borderRadius: 32, backgroundColor: color.navTile },
  pressed: { opacity: 0.6 },
  label: { ...navType.tab, textAlign: 'center' },
  badge: {
    position: 'absolute', top: -5, left: 15, minWidth: 18, minHeight: 18, paddingHorizontal: 4,
    borderRadius: radius.pill, backgroundColor: color.brand500, alignItems: 'center', justifyContent: 'center',
  },
  badgeText: { ...navType.badge, color: color.ink },
});
