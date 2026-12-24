import { useLocalSearchParams, useRouter } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useNavInset } from '@/components/nav/useNavInset';
import { OverviewTab } from '@/components/patient/OverviewTab';
import { type PatientTab, SegmentedTabs } from '@/components/patient/SegmentedTabs';
import { TimelineTab } from '@/components/patient/TimelineTab';
import { AppText, Avatar, EmptyState, NotFound, Screen, ScreenHeader } from '@/components/ui';
import { PeopleTab } from '@/components/visitor/PeopleTab';
import { copy } from '@/constants/copy';
import { useLeave } from '@/lib/useLeave';
import { useCurrentNurse } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { color, space } from '@/theme';

export default function PatientDetail() {
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const router = useRouter();
  const leave = useLeave('/patients');
  const nurse = useCurrentNurse();
  const patient = useAppStore((s) => s.patients.find((p) => p.id === id));
  const inset = useNavInset();
  if (!patient) return <NotFound />;

  const assigned = nurse.assignedPatientIds.includes(patient.id);
  const tabs: PatientTab[] = patient.isDementia ? ['overview', 'timeline', 'people'] : ['overview', 'timeline'];
  const current = tabs.find((t) => t === tab) ?? 'overview';
  const show = (next: PatientTab) => router.setParams({ tab: next });

  return (
    <Screen>
      <ScreenHeader title={patient.name} onBack={leave} />
      {assigned ? (
        <ScrollView stickyHeaderIndices={[1]} contentContainerStyle={{ paddingBottom: inset }}>
          <View style={styles.meta}>
            <Avatar name={patient.name} size={48} photoUri={patient.photoUri} />
            <AppText style={styles.flex}>{copy.common.bed(patient.bedId)} · {copy.patient.age(patient.age)}</AppText>
          </View>
          <View style={styles.tabs}><SegmentedTabs tabs={tabs} value={current} onChange={show} /></View>
          <View style={styles.content}>
            {current === 'overview' ? <OverviewTab patient={patient} /> : null}
            {current === 'timeline' ? <TimelineTab patient={patient} onOverview={() => show('overview')} /> : null}
            {current === 'people' ? <PeopleTab patient={patient} /> : null}
          </View>
        </ScrollView>
      ) : (
        <EmptyState icon={Lock} title={copy.common.bed(patient.bedId)} body={copy.restricted} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg },
  tabs: { paddingHorizontal: space.lg, paddingVertical: space.sm, backgroundColor: color.bg },
  content: { paddingHorizontal: space.lg, paddingTop: space.sm },
  flex: { flex: 1 },
});
