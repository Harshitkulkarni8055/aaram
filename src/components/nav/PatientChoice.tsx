import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/components/ui/Avatar';
import { copy } from '@/constants/copy';
import type { Patient } from '@/data/types';
import { bedLabel, firstName } from '@/lib/format';
import { color, navType, radius } from '@/theme';

type Props = { patient: Patient; selected: boolean; onSelect: (id: string) => void };

export function PatientChoice({ patient, selected, onSelect }: Props) {
  return (
    <Pressable
      onPress={() => onSelect(patient.id)}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={copy.nav.patientLabel(patient.name, bedLabel(patient.bedId).toLowerCase())}
      style={styles.choice}
    >
      <View>
        <Avatar name={patient.name} size={56} photoUri={patient.photoUri} />
        {selected ? (
          <>
            <View style={styles.ring} />
            <View style={styles.tick}><Check size={14} strokeWidth={3} color={color.ink} /></View>
          </>
        ) : null}
      </View>
      <Text style={styles.name} numberOfLines={1} maxFontSizeMultiplier={1.3}>{firstName(patient.name)}</Text>
      <Text style={styles.bed} maxFontSizeMultiplier={1.3}>{patient.bedId}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  choice: { width: 80, minHeight: 98, alignItems: 'center' },
  // 3 ring outside a 2 gap, so the panel shows between the ring and the avatar.
  ring: {
    position: 'absolute', top: -5, left: -5, right: -5, bottom: -5, borderWidth: 3,
    borderColor: color.brand500, borderRadius: radius.pill,
  },
  tick: {
    position: 'absolute', right: -3, bottom: -3, width: 18, height: 18, borderRadius: radius.pill,
    backgroundColor: color.brand500, alignItems: 'center', justifyContent: 'center',
  },
  name: { ...navType.name, color: color.navActive, marginTop: 4 },
  bed: { ...navType.bed, color: color.navText },
});
