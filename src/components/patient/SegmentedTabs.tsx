import { StyleSheet, View } from 'react-native';
import { AppText, Press } from '@/components/ui';
import { copy } from '@/constants/copy';
import { color, radius, space, tap } from '@/theme';

export type PatientTab = 'overview' | 'timeline' | 'people';
type Props = { tabs: PatientTab[]; value: PatientTab; onChange: (tab: PatientTab) => void };

export function SegmentedTabs({ tabs, value, onChange }: Props) {
  return (
    <View style={styles.track} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const on = tab === value;
        return (
          <Press key={tab} onPress={() => onChange(tab)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[styles.tab, on && styles.on]}>
            <AppText variant="bodyStrong" tone={on ? 'slate600' : 'muted'} maxFontSizeMultiplier={1.3} style={styles.label}>
              {copy.patient.tabs[tab]}
            </AppText>
            <View style={[styles.line, on && styles.lineOn]} />
          </Press>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', minHeight: tap.min, borderRadius: radius.md, backgroundColor: color.brand50 },
  tab: { flex: 1, minHeight: tap.min, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, paddingHorizontal: space.xs },
  on: { backgroundColor: color.surface, borderWidth: 1, borderColor: color.border },
  label: { textAlign: 'center' },
  line: { height: 2, width: 48, borderRadius: radius.pill },
  lineOn: { backgroundColor: color.brand500 },
});
