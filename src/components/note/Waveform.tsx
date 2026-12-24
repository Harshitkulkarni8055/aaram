import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import { color, motion, radius } from '@/theme';

const MAX = 56;
const bars = Array.from({ length: 24 }, (_, i) => ({
  low: 8 + ((i * 5) % 11),
  high: 26 + ((i * 17) % 31),
  duration: motion.waveform.min + ((i * 73) % (motion.waveform.max - motion.waveform.min)),
}));

function Bar({ low, high, duration, running }: (typeof bars)[number] & { running: boolean }) {
  const height = useSharedValue(running ? low : (low + high) / 2);
  useEffect(() => {
    if (!running) return;
    height.set(withRepeat(withTiming(high, { duration }), -1, true));
    return () => cancelAnimation(height);
  }, [running, high, duration, height]);
  const style = useAnimatedStyle(() => ({ height: height.get() }));
  return <Animated.View style={[styles.bar, style]} />;
}

export function Waveform({ running }: { running: boolean }) {
  const reduced = useReducedMotion();
  return (
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {bars.map((b, i) => <Bar key={i} {...b} running={running && !reduced} />)}
    </View>
  );
}

export function RecordDot() {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    opacity.set(withRepeat(withTiming(0.35, { duration: motion.recordDot.duration / 2 }), -1, true));
    return () => cancelAnimation(opacity);
  }, [reduced, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.View style={[styles.dot, style]} />;
}

const styles = StyleSheet.create({
  row: { height: MAX, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  bar: { width: 4, borderRadius: radius.pill, backgroundColor: color.brand500 },
  dot: { width: 12, height: 12, borderRadius: radius.pill, backgroundColor: color.critical },
});
