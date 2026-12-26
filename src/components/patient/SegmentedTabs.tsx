import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Press } from '@/components/ui';
import { copy } from '@/constants/copy';
import { color, radius, space, tap } from '@/theme';

export type PatientTab = 'overview' | 'timeline' | 'people' | 'ask';
type Props = { tabs: PatientTab[]; value: PatientTab; onChange: (tab: PatientTab) => void };

const LINE = 32;

export function SegmentedTabs({ tabs, value, onChange }: Props) {
  const [width, setWidth] = useState(0);
  const each = width / tabs.length;
  const left = each * tabs.indexOf(value) + (each - LINE) / 2;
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
      {width > 0 ? <View style={[styles.line, { left }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', marginBottom: -space.sm },
  tab: { flex: 1, minHeight: tap.min, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xs },
  label: { textAlign: 'center' },
  line: { position: 'absolute', bottom: 4, height: 3, width: LINE, borderRadius: radius.pill, backgroundColor: color.primary },
});
