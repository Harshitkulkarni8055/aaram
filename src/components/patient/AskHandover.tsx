import { ArrowLeftRight, Clock } from '@/components/icons';
import { StyleSheet, View } from 'react-native';
import { AppText, SecondaryButton } from '@/components/ui';
import { copy } from '@/constants/copy';
import type { Patient } from '@/data/types';
import { firstName } from '@/lib/format';
import { holderOf } from '@/lib/handover';
import { haptics } from '@/lib/haptics';
import { useAppStore } from '@/store/useAppStore';
import { showToast } from '@/store/useToast';
import { color, space, tap } from '@/theme';

// For a patient this nurse can only read: ask the assigned nurse to hand them over.
export function AskHandover({ patient }: { patient: Patient }) {
  const holder = useAppStore((s) => holderOf(s.nurses, patient.id));
  const asked = useAppStore((s) => s.requests.some((r) => r.patientId === patient.id && r.byId === s.currentNurseId));
  if (!holder) return null;
  const name = firstName(holder.name);
  if (asked) {
    return (
      <View style={styles.row}>
        <Clock size={20} strokeWidth={2} color={color.info} />
        <AppText tone="info" style={styles.flex}>{copy.handover.asked(name)}</AppText>
      </View>
    );
  }
  return (
    <SecondaryButton
      label={copy.handover.ask}
      a11yLabel={copy.handover.askLabel(patient.name, name)}
      icon={ArrowLeftRight}
      height={tap.min}
      onPress={() => {
        useAppStore.getState().requestHandover(patient.id);
        haptics.success();
        showToast(copy.handover.askedToast(name));
      }}
    />
  );
}

const styles = StyleSheet.create({
  row: { minHeight: tap.min, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
});
