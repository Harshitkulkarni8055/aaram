import { StyleSheet, View } from 'react-native';
import { AppText, Avatar, cardStyle, Chevron, Press } from '@/components/ui';
import type { Patient } from '@/data/types';
import { bedLabel } from '@/lib/format';
import { space } from '@/theme';

export function PatientRow({ patient, onPress }: { patient: Patient; onPress: () => void }) {
  return (
    <Press onPress={onPress} accessibilityLabel={`${patient.name}, ${bedLabel(patient.bedId).toLowerCase()}`} style={[cardStyle(), styles.row]}>
      <Avatar name={patient.name} size={40} photoUri={patient.photoUri} />
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{patient.name}</AppText>
        <AppText tone="muted">{patient.bedId}</AppText>
      </View>
      <Chevron />
    </Press>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  flex: { flex: 1 },
});
