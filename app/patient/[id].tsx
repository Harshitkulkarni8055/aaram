import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, Lock } from '@/components/icons';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useNavInset } from '@/components/nav/useNavInset';
import { OverviewTab } from '@/components/patient/OverviewTab';
import { type PatientTab, SegmentedTabs } from '@/components/patient/SegmentedTabs';
import { TimelineTab } from '@/components/patient/TimelineTab';
import { AskHandover } from '@/components/patient/AskHandover';
import { PatientHeader } from '@/components/patient/PatientHeader';
import { Avatar, BrandHeader, EmptyState, NotFound, Press, Screen, underHeader } from '@/components/ui';
import { PeopleTab } from '@/components/visitor/PeopleTab';
import { copy } from '@/constants/copy';
import { firstName, maskedName } from '@/lib/format';
import { holderOf } from '@/lib/handover';
import { useLeave } from '@/lib/useLeave';
import { useCurrentNurse } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { color, motion, space, tap } from '@/theme';

export default function PatientDetail() {
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const router = useRouter();
  const leave = useLeave('/patients');
  const nurse = useCurrentNurse();
  const patient = useAppStore((s) => s.patients.find((p) => p.id === id));
  const holder = useAppStore((s) => holderOf(s.nurses, id));
  const inset = useNavInset();
  if (!patient) return <NotFound />;

  const assigned = nurse.assignedPatientIds.includes(patient.id);
  const tabs: PatientTab[] = patient.isDementia ? ['overview', 'timeline', 'people'] : ['overview', 'timeline'];
  const current = tabs.find((t) => t === tab) ?? 'overview';
  const show = (next: PatientTab) => router.setParams({ tab: next });

  return (
    <Screen
      header={(
        <BrandHeader
          title={assigned ? patient.name : maskedName(patient)}
          subtitle={assigned ? [copy.patient.age(patient.age), patient.isDementia ? copy.common.dementia : null, patient.room].filter(Boolean).join(' · ') : undefined}
          start={(
            <Press onPress={leave} accessibilityLabel={copy.common.back} style={styles.back}>
              <ChevronLeft size={28} strokeWidth={2} color={color.onBrand} />
            </Press>
          )}
          end={assigned ? <Avatar name={patient.name} size={64} photoUri={patient.photoUri} /> : null}
        >
          {assigned ? <SegmentedTabs tabs={tabs} value={current} onChange={show} /> : null}
        </BrandHeader>
      )}
    >
      {assigned ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: inset }]}>
          {current === 'overview' ? <PatientHeader patient={patient} /> : null}
          <Animated.View key={current} entering={FadeIn.duration(motion.fade.duration)}>
            {current === 'overview' ? <OverviewTab patient={patient} /> : null}
            {current === 'timeline' ? <TimelineTab patient={patient} onOverview={() => show('overview')} /> : null}
            {current === 'people' ? <PeopleTab patient={patient} /> : null}
          </Animated.View>
        </ScrollView>
      ) : (
        <View style={styles.content}>
          <EmptyState icon={Lock} title={maskedName(patient)} body={copy.restricted(firstName(holder?.name ?? ''))} />
          <AskHandover patient={patient} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { width: tap.min, height: tap.min, marginLeft: -space.md, marginRight: -space.sm, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: space.lg, paddingTop: underHeader, gap: space.xxl },
});
