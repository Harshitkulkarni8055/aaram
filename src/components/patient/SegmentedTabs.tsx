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
          <Press key={tab} onPress={() => onChange(tab)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={styles.tab}>
            <AppText variant="bodyStrong" tone={on ? 'onDark' : 'navText'} maxFontSizeMultiplier={1.3} style={styles.label}>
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
  track: { flexDirection: 'row', marginBottom: -space.sm },
  tab: { flex: 1, minHeight: tap.min, alignItems: 'center', justifyContent: 'center', gap: space.xs, paddingHorizontal: space.xs },
  label: { textAlign: 'center' },
  line: { height: 3, width: 32, borderRadius: radius.pill },
  lineOn: { backgroundColor: color.accent },
});
