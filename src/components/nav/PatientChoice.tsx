import { Check } from 'lucide-react-native';
import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Avatar } from '@/components/ui/Avatar';
import { Press } from '@/components/ui/Press';
import type { Patient } from '@/data/types';
import { firstName, withRoom } from '@/lib/format';
import { color, navType, radius } from '@/theme';

type Props = { patient: Patient; selected: boolean; onSelect: (id: string) => void; style?: StyleProp<ViewStyle> };

export function PatientChoice({ patient, selected, onSelect, style }: Props) {
  return (
    <Press
      onPress={() => onSelect(patient.id)}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={withRoom(patient)}
      style={[styles.choice, selected && styles.chosen, style]}
      pressedStyle={styles.pressed}
    >
      <View>
        <Avatar name={patient.name} size={48} photoUri={patient.photoUri} />
        {selected ? <View style={styles.tick}><Check size={14} strokeWidth={3} color={color.ink} /></View> : null}
      </View>
      <Text style={styles.name} numberOfLines={1} maxFontSizeMultiplier={1.3}>{firstName(patient.name)}</Text>
      {patient.room ? <Text style={styles.room} numberOfLines={1} maxFontSizeMultiplier={1.3}>{patient.room}</Text> : null}
    </Press>
  );
}

const styles = StyleSheet.create({
  choice: {
    alignItems: 'center', paddingVertical: 10, paddingHorizontal: 6, borderRadius: radius.md, borderWidth: 2,
    borderColor: color.navTile, backgroundColor: color.navTile,
  },
  chosen: { borderColor: color.brand500 },
  pressed: { backgroundColor: color.navPressed },
  tick: {
    position: 'absolute', right: -4, bottom: -4, width: 20, height: 20, borderRadius: radius.pill,
    backgroundColor: color.brand500, alignItems: 'center', justifyContent: 'center',
  },
  name: { ...navType.name, color: color.navActive, marginTop: 4 },
  room: { ...navType.bed, color: color.navText },
});
