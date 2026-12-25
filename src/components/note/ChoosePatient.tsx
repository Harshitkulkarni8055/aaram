import { useRouter } from 'expo-router';
import { UsersRound } from '@/components/icons';
import { ScrollView, StyleSheet } from 'react-native';
import { PatientRow } from '@/components/patient/PatientPicker';
import { EmptyState, Screen, ScreenHeader, underHeader } from '@/components/ui';
import { copy } from '@/constants/copy';
import { useLeave } from '@/lib/useLeave';
import { useAssignedPatients } from '@/store/selectors';
import { space } from '@/theme';

// Shown when a note opens without a valid patient. Never guess one.
export function ChoosePatient() {
  const router = useRouter();
  const patients = useAssignedPatients();
  const leave = useLeave();
  return (
    <Screen header={<ScreenHeader title={copy.note.whoFor} icon="close" onBack={leave} />}>
      <ScrollView contentContainerStyle={styles.list}>
        {patients.length === 0 ? <EmptyState icon={UsersRound} title={copy.patients.empty} body={copy.patients.emptyBody} /> : null}
        {patients.map((p) => <PatientRow key={p.id} patient={p} onPress={() => router.setParams({ patientId: p.id })} />)}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({ list: { padding: space.lg, paddingTop: underHeader, gap: space.md } });
