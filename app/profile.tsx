import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LogEntry } from '@/components/patient/LogEntry';
import { NoteRow } from '@/components/patient/NoteCard';
import { PatientRow } from '@/components/patient/PatientPicker';
import { AppText, Avatar, Screen, ScreenHeader, SectionTitle, underHeader } from '@/components/ui';
import { copy, languageNameEnglish } from '@/constants/copy';
import { firstName } from '@/lib/format';
import { holderOf } from '@/lib/handover';
import { useLeave } from '@/lib/useLeave';
import { useAssignedPatients, useCurrentNurse } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { space } from '@/theme';

export default function Profile() {
  const router = useRouter();
  const leave = useLeave('/more');
  const insets = useSafeAreaInsets();
  const nurse = useCurrentNurse();
  const assigned = useAssignedPatients();
  const patients = useAppStore((s) => s.patients);
  const nurses = useAppStore((s) => s.nurses);
  const notes = useAppStore((s) => s.notes);
  const mine = useMemo(
    () => notes.filter((n) => n.authorId === nurse.id).sort((a, b) => b.timestamp - a.timestamp).slice(0, 5),
    [notes, nurse.id],
  );
  const open = (id: string, tab = 'overview') => router.push(`/patient/${id}?tab=${tab}`);

  return (
    <Screen header={<ScreenHeader title={copy.profile.title} onBack={leave} />}>
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + space.xxl }]}>
        <View style={styles.who}>
          <Avatar name={nurse.name} size={88} />
          <AppText variant="title" style={styles.centred}>{nurse.name}</AppText>
          <AppText tone="muted">{nurse.languages.map((l) => languageNameEnglish[l]).join(', ')}</AppText>
        </View>
        <View style={styles.gap}>
          <SectionTitle>{copy.profile.assigned}</SectionTitle>
          {assigned.length === 0 ? <AppText tone="muted">{copy.profile.noPatients}</AppText> : null}
          {assigned.map((p) => <PatientRow key={p.id} patient={p} onPress={() => open(p.id)} />)}
        </View>
        <View style={styles.gap}>
          <SectionTitle>{copy.profile.recent}</SectionTitle>
          {mine.length === 0 ? <AppText tone="muted">{copy.profile.noNotes}</AppText> : null}
          <View>
            {mine.map((note, i) => {
              const last = i === mine.length - 1;
              const patient = patients.find((p) => p.id === note.patientId);
              if (!patient) return null;
              if (!nurse.assignedPatientIds.includes(patient.id)) {
                return <LogEntry key={note.id} last={last} dated item={{ note, patient, author: nurse.name, holder: holderOf(nurses, patient.id)?.name ?? '', restricted: true, handoverOpen: false }} onPress={() => {}} />;
              }
              return <NoteRow key={note.id} last={last} note={note} patient={patient} author={firstName(nurse.name)} onPress={() => open(patient.id, 'timeline')} />;
            })}
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.lg, paddingTop: underHeader, gap: space.xxl },
  who: { alignItems: 'center', gap: space.xs },
  centred: { textAlign: 'center' },
  gap: { gap: space.md },
});
