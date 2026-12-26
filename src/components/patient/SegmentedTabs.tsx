import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { AppText, Press } from '@/components/ui';
import { copy } from '@/constants/copy';
import { color, motion, radius, space, tap } from '@/theme';

export type PatientTab = 'overview' | 'timeline' | 'people';
type Props = { tabs: PatientTab[]; value: PatientTab; onChange: (tab: PatientTab) => void };

const LINE = 32;

export function SegmentedTabs({ tabs, value, onChange }: Props) {
  const [width, setWidth] = useState(0);
  const index = tabs.indexOf(value);
  const at = useSharedValue(index);
  useEffect(() => {
    at.set(withTiming(index, { duration: motion.fade.duration, easing: Easing.out(Easing.cubic) }));
  }, [index, at]);
  const each = width / tabs.length;
  const line = useAnimatedStyle(() => ({ transform: [{ translateX: each * at.get() + (each - LINE) / 2 }] }));
  return (
    <View style={styles.track} accessibilityRole="tablist" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {tabs.map((tab) => {
        const on = tab === value;
        return (
          <Press key={tab} onPress={() => onChange(tab)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={styles.tab}>
            <AppText variant={on ? 'bodyStrong' : 'body'} tone="onBrand" maxFontSizeMultiplier={1.3} style={styles.label}>
              {copy.patient.tabs[tab]}
            </AppText>
          </Press>
        );
      })}
      {width > 0 ? <Animated.View style={[styles.line, line]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', marginBottom: -space.sm },
  tab: { flex: 1, minHeight: tap.min, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xs },
  label: { textAlign: 'center' },
  line: { position: 'absolute', left: 0, bottom: 4, height: 3, width: LINE, borderRadius: radius.pill, backgroundColor: color.primary },
});
