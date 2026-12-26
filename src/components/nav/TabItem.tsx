import type { LucideIcon } from '@/components/icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Extrapolation, FadeIn, FadeOut, interpolate, type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { color, motion, navType, radius } from '@/theme';

type Props = {
  label: string; a11yLabel: string; icon: LucideIcon; active: boolean; badge?: number; onPress: () => void;
  progress: SharedValue<number>;
};

// Closed: the icon alone. Open: the icon moves up and its name fades in below it.
export function TabItem({ label, a11yLabel, icon: Icon, active, badge = 0, onPress, progress }: Props) {
  const tint = active ? color.navActive : color.navText;
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(progress.get(), [0, 1], [0, -17]) }] }));
  const name = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0.35, 0.85], [0, 1], Extrapolation.CLAMP),
  }));
  return (
    <Pressable
      onPress={onPress}
      android_disableSound // the haptic tick is the only feedback
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={a11yLabel}
      style={styles.item}
    >
      {({ pressed }) => (
        <>
          {active ? (
            <Animated.View entering={FadeIn.duration(motion.fade.duration)} exiting={FadeOut.duration(motion.fade.duration)} style={styles.capsule} />
          ) : pressed ? <View style={[styles.capsule, styles.pressed]} /> : null}
          <Animated.View style={lift}>
            <Icon size={24} strokeWidth={2} color={tint} />
            {badge > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText} maxFontSizeMultiplier={1.15}>{badge > 9 ? '9+' : badge}</Text>
              </View>
            ) : null}
          </Animated.View>
          <Animated.View style={[styles.name, name]}>
            <Text style={[styles.label, { color: tint }]} maxFontSizeMultiplier={1.1} numberOfLines={2}>{label}</Text>
          </Animated.View>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  capsule: { ...StyleSheet.absoluteFill, borderRadius: 26, backgroundColor: color.navTile },
  pressed: { opacity: 0.6 },
  name: { position: 'absolute', left: 0, right: 0, bottom: 4, height: 36, pointerEvents: 'none' },
  label: { ...navType.tab, textAlign: 'center' },
  badge: {
    position: 'absolute', top: -6, left: 15, minWidth: 18, minHeight: 18, paddingHorizontal: 4,
    borderRadius: radius.pill, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center',
  },
  badgeText: { ...navType.badge, color: color.ink },
});
