import { useRouter } from 'expo-router';
import { ArrowLeftRight, Keyboard, Mic } from 'lucide-react-native';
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

const FIT = 3; // up to three patients share the width; more than that scroll
const WIDTH = 88;
const GAP = 8;

export function QuickNotePanel() {
  const router = useRouter();
  const { open, patientId, setOpen, selectPatient } = useQuickNote();
  const patients = useAssignedPatients();
  const heading = useRef<ComponentRef<typeof Text>>(null);
  const row = useRef<ComponentRef<typeof ScrollView>>(null);
  const chosen = patients.find((p) => p.id === patientId);
  const fits = patients.length <= FIT;

  useEffect(() => {
    if (!open) return;
    focusOn(heading.current);
    const at = patients.findIndex((p) => p.id === useQuickNote.getState().patientId);
    row.current?.scrollTo({ x: Math.max(0, at) * (WIDTH + GAP), animated: false });
  }, [open, patients]);

  // With nobody chosen, the next screen asks who it is for. The app never guesses.
  const start = (path: '/note/record' | '/note/type' | '/handover') => {
    setOpen(false);
    router.push(chosen ? `${path}?patientId=${chosen.id}` : path);
  };

  const choices = patients.map((p) => (
    <PatientChoice
      key={p.id}
      patient={p}
      selected={p.id === patientId}
      onSelect={(id) => { haptics.select(); selectPatient(id); }}
      style={fits ? styles.share : styles.fixed}
    />
  ));

  return (
    <View style={styles.panel}>
      <Text ref={heading} style={styles.heading} accessibilityRole="header" maxFontSizeMultiplier={1.3} numberOfLines={1}>
        {chosen ? copy.nav.newNoteFor(firstName(chosen.name)) : copy.nav.newNote}
      </Text>
      {patients.length === 0 ? (
        <Text style={styles.none} maxFontSizeMultiplier={1.3}>{copy.nav.noPatients}</Text>
      ) : (
        <>
          {fits ? (
            <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={copy.nav.choosePatient}>{choices}</View>
          ) : (
            <ScrollView
              ref={row}
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.scroll}
              contentContainerStyle={styles.scrollRow}
              accessibilityRole="radiogroup"
              accessibilityLabel={copy.nav.choosePatient}
            >
              {choices}
            </ScrollView>
          )}
          <View style={styles.row}>
            <NoteTile main label={copy.nav.record} icon={Mic} onPress={() => start('/note/record')} />
            <NoteTile label={copy.nav.type} icon={Keyboard} onPress={() => start('/note/type')} />
            <NoteTile label={copy.nav.handOver} icon={ArrowLeftRight} onPress={() => start('/handover')} />
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 16, paddingBottom: 12, gap: 12 },
  heading: { ...navType.heading, color: color.navActive },
  none: { ...type.body, color: color.navText },
  row: { flexDirection: 'row', gap: GAP },
  share: { flex: 1 },
  fixed: { width: WIDTH },
  scroll: { flexGrow: 0, marginHorizontal: -16 },
  scrollRow: { paddingHorizontal: 16, gap: GAP },
});
