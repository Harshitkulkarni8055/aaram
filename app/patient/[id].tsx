import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, Lock } from '@/components/icons';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SERVER } from '@/api/client';
import { AskTab } from '@/components/patient/AskTab';
import { useNavInset } from '@/components/nav/useNavInset';
import { OverviewTab } from '@/components/patient/OverviewTab';
import { type PatientTab, SegmentedTabs } from '@/components/patient/SegmentedTabs';
import { TimelineTab } from '@/components/patient/TimelineTab';
import { AskHandover } from '@/components/patient/AskHandover';
import { PatientHeader } from '@/components/patient/PatientHeader';
import { Avatar, BrandHeader, InfoNote, NotFound, Press, Screen, underHeader } from '@/components/ui';
import { FirstContactCard } from '@/components/visitor/FirstContactCard';
import { PeopleTab } from '@/components/visitor/PeopleTab';
import { VisitorChecks } from '@/components/visitor/VisitorChecks';
import { copy } from '@/constants/copy';
import { firstName } from '@/lib/format';
import { holderOf } from '@/lib/handover';
import { useLeave } from '@/lib/useLeave';
import { useCurrentNurse } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { color, space, tap } from '@/theme';

export default function PatientDetail() {
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const router = useRouter();
  const leave = useLeave('/patients');
  const nurse = useCurrentNurse();
  const patient = useAppStore((s) => s.patients.find((p) => p.id === id));
  const holder = useAppStore((s) => holderOf(s.nurses, id));
  const inset = useNavInset();
  if (!patient) return <NotFound />;

  // Everyone in the home can read a record. Only the assigned nurse can change it.
  const assigned = nurse.assignedPatientIds.includes(patient.id);
  const tabs: PatientTab[] = ['overview', 'timeline', ...(patient.isDementia || SERVER ? ['people' as const] : []), ...(SERVER ? ['ask' as const] : [])];
  const current = tabs.find((t) => t === tab) ?? 'overview';
  const show = (next: PatientTab) => router.setParams({ tab: next });

  return (
    <Screen
      header={(
        <BrandHeader
          title={patient.name}
          subtitle={[copy.patient.age(patient.age), patient.isDementia ? copy.common.dementia : null, patient.room].filter(Boolean).join(' · ')}
          start={(
            <Press onPress={leave} accessibilityLabel={copy.common.back} style={styles.back}>
              <ChevronLeft size={28} strokeWidth={2} color={color.onBrand} />
            </Press>
          )}
          end={<Avatar name={patient.name} size={64} photoUri={patient.photoUri} />}
        >
          <SegmentedTabs tabs={tabs} value={current} onChange={show} />
        </BrandHeader>
      )}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: inset }]}>
        {assigned ? null : (
          <View style={styles.reading}>
            <InfoNote icon={Lock} text={copy.confidential.patient(firstName(holder?.name ?? ''))} />
            <AskHandover patient={patient} />
          </View>
        )}
        {current === 'overview' ? <PatientHeader patient={patient} canEdit={assigned && !SERVER} /> : null}
        {current === 'overview' && SERVER ? <FirstContactCard patientId={patient.id} /> : null}
        {current === 'overview' ? <OverviewTab patient={patient} canEdit={assigned} /> : null}
        {current === 'timeline' ? <TimelineTab patient={patient} canEdit={assigned} onOverview={() => show('overview')} /> : null}
        {current === 'ask' ? <AskTab key={patient.id} patient={patient} /> : null}
        {current === 'people' ? (SERVER ? <VisitorChecks patient={patient} /> : <PeopleTab patient={patient} canEdit={assigned} />) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { width: tap.min, height: tap.min, marginLeft: -space.md, marginRight: -space.sm, alignItems: 'center', justifyContent: 'center' },
  reading: { gap: space.md },
  content: { paddingHorizontal: space.lg, paddingTop: underHeader, gap: space.xxl },
});
