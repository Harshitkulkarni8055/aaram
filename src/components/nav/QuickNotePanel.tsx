import { useRouter } from 'expo-router';
import { Keyboard, Mic } from 'lucide-react-native';
import { type ComponentRef, useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { copy } from '@/constants/copy';
import { focusOn } from '@/lib/a11y';
import { firstName } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { useAssignedPatients } from '@/store/selectors';
import { useQuickNote } from '@/store/useQuickNote';
import { color, navType, type } from '@/theme';
import { NoteTile } from './NoteTile';
import { PatientChoice } from './PatientChoice';

const STEP = 88; // one choice plus its gap

export function QuickNotePanel() {
  const router = useRouter();
  const { open, patientId, setOpen, selectPatient } = useQuickNote();
  const patients = useAssignedPatients();
  const heading = useRef<ComponentRef<typeof Text>>(null);
  const row = useRef<ComponentRef<typeof ScrollView>>(null);
  const chosen = patients.find((p) => p.id === patientId);

  useEffect(() => {
    if (!open) return;
    focusOn(heading.current);
    const at = patients.findIndex((p) => p.id === useQuickNote.getState().patientId);
    row.current?.scrollTo({ x: Math.max(0, at) * STEP, animated: false });
  }, [open, patients]);

  const start = (kind: 'record' | 'type') => {
    if (!chosen) return;
    setOpen(false);
    router.push(`/note/${kind}?patientId=${chosen.id}`);
  };

  return (
    <View style={styles.panel}>
      <Text ref={heading} style={styles.heading} accessibilityRole="header" maxFontSizeMultiplier={1.3} numberOfLines={1}>
        {chosen ? copy.nav.newNoteFor(firstName(chosen.name)) : copy.nav.newNote}
      </Text>
      {patients.length === 0 ? (
        <Text style={styles.none} maxFontSizeMultiplier={1.3}>{copy.nav.noPatients}</Text>
      ) : (
        <>
          <ScrollView
            ref={row}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.scroll}
            contentContainerStyle={styles.patients}
            accessibilityRole="radiogroup"
            accessibilityLabel={copy.nav.choosePatient}
          >
            {patients.map((p) => (
              <PatientChoice
                key={p.id}
                patient={p}
                selected={p.id === patientId}
                onSelect={(id) => { haptics.select(); selectPatient(id); }}
              />
            ))}
          </ScrollView>
          <View style={styles.tiles}>
            <NoteTile label={copy.nav.record} icon={Mic} disabled={!chosen} onPress={() => start('record')} />
            <NoteTile label={copy.nav.type} icon={Keyboard} disabled={!chosen} onPress={() => start('type')} />
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flex: 1, padding: 16 },
  heading: { ...navType.heading, color: color.navActive },
  none: { ...type.body, color: color.navText, marginTop: 12 },
  // The row bleeds to the panel edges. 6 of its top space is padding, so the ring is not clipped.
  scroll: { flexGrow: 0, marginHorizontal: -16, marginTop: 6 },
  patients: { paddingHorizontal: 16, paddingTop: 6, gap: 8 },
  tiles: { flexDirection: 'row', gap: 12, marginTop: 16 },
});
