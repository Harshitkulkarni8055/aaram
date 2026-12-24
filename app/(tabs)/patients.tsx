import { useRouter } from 'expo-router';
import { UsersRound } from 'lucide-react-native';
import { type ComponentRef, useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useNavInset } from '@/components/nav/useNavInset';
import { PatientCard } from '@/components/patient/PatientCard';
import { AppText, EmptyState, Screen } from '@/components/ui';
import { copy } from '@/constants/copy';
import { confirmedFacts, todoCount } from '@/lib/facts';
import { useAssignedPatients, useNurseName } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { useOnTabReselect } from '@/store/useTabReselect';
import { space } from '@/theme';

export default function MyPatients() {
  const router = useRouter();
  const patients = useAssignedPatients();
  const notes = useAppStore((s) => s.notes);
  const handovers = useAppStore((s) => s.handovers);
  const nameOf = useNurseName();
  const inset = useNavInset();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useOnTabReselect('/patients', () => scroll.current?.scrollTo({ y: 0 }));

  const cards = useMemo(() => patients
    .map((patient) => ({
      patient,
      todo: todoCount(notes, handovers, patient.id),
      facts: confirmedFacts(notes, patient.id, ['preference', 'avoid']).slice(0, 3),
      latest: notes.filter((n) => n.patientId === patient.id).sort((a, b) => b.timestamp - a.timestamp)[0],
    }))
    .sort((a, b) => Number(b.todo > 0) - Number(a.todo > 0) || a.patient.bedId.localeCompare(b.patient.bedId)),
  [patients, notes, handovers]);

  return (
    <Screen>
      <ScrollView ref={scroll} contentContainerStyle={[styles.list, { paddingBottom: inset }]}>
        <View>
          <AppText variant="title" accessibilityRole="header">{copy.patients.title}</AppText>
          <AppText variant="caption" tone="muted">{copy.patients.assigned(patients.length)}</AppText>
        </View>
        {cards.length === 0 ? <EmptyState icon={UsersRound} title={copy.patients.empty} body={copy.patients.emptyBody} /> : null}
        {cards.map((c) => (
          <PatientCard
            key={c.patient.id}
            {...c}
            author={nameOf(c.latest?.authorId ?? null)}
            onPress={() => router.push(`/patient/${c.patient.id}?tab=overview`)}
          />
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({ list: { padding: space.lg, gap: space.md } });
