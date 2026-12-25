import { type StyleProp, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { AppText, Avatar, cardStyle, categoryLook, Chevron, Divider, NoteText, Press, TodoPill } from '@/components/ui';
import { copy } from '@/constants/copy';
import type { Note, Patient } from '@/data/types';
import type { Fact } from '@/lib/facts';
import { firstName, formatStampInline, withRoom } from '@/lib/format';
import { color, noteType, space } from '@/theme';

type CompactProps = { patient: Patient; todo: number; onPress: () => void };
type TileProps = CompactProps & { style?: StyleProp<ViewStyle> };

export function CompactPatientCard({ patient, todo, onPress, style }: TileProps) {
  return (
    <Press
      onPress={onPress}
      accessibilityLabel={copy.home.patientLabel(withRoom(patient), todo)}
      style={[cardStyle(), styles.compact, style]}
    >
      <Avatar name={patient.name} size={48} photoUri={patient.photoUri} />
      <View style={styles.grow}>
        <AppText variant="bodyStrong">{firstName(patient.name)}</AppText>
        {patient.room ? <AppText tone="muted">{patient.room}</AppText> : null}
      </View>
      <TodoPill count={todo} />
    </Press>
  );
}

type Props = CompactProps & { facts: Fact[]; latest?: Note; author: string };

export function PatientCard({ patient, todo, facts, latest, author, onPress }: Props) {
  const updated = latest ? copy.patients.updated(formatStampInline(latest.timestamp), firstName(author)) : '';
  return (
    <Press
      onPress={onPress}
      accessibilityLabel={`${copy.home.patientLabel(withRoom(patient), todo)} ${updated}`}
      accessibilityHint={copy.patients.hint}
      style={cardStyle()}
    >
      <View style={styles.top}>
        <Avatar name={patient.name} size={56} photoUri={patient.photoUri} />
        <View style={styles.names}>
          <AppText variant="heading">{patient.name}</AppText>
          <AppText tone="muted">
            {[copy.patient.age(patient.age), patient.isDementia ? copy.common.dementia : null, patient.room].filter(Boolean).join(', ')}
          </AppText>
        </View>
        <TodoPill count={todo} />
      </View>
      <Divider />
      {facts.length === 0 ? <AppText tone="muted">{copy.patients.noPreferences}</AppText> : (
        <View style={styles.facts}>{facts.map((f) => <FactLine key={f.proposal.id} fact={f} />)}</View>
      )}
      <Divider />
      <View style={styles.bottom}>
        <AppText variant="caption" tone="muted" style={styles.flex}>{updated}</AppText>
        <Chevron />
      </View>
    </Press>
  );
}

// The icon is quiet and sits in a box as tall as the first line of text, so it stays centred on it in every script and text size.
export function FactLine({ fact }: { fact: Fact }) {
  const { icon: Icon } = categoryLook[fact.proposal.category];
  const { fontScale } = useWindowDimensions();
  const height = noteType[fact.note.language].regular.lineHeight * fontScale;
  return (
    <View style={styles.fact}>
      <View style={[styles.factIcon, { height }]}><Icon size={18} strokeWidth={2} color={color.muted} /></View>
      <NoteText text={fact.proposal.text} language={fact.note.language} style={styles.flex} />
    </View>
  );
}

const styles = StyleSheet.create({
  compact: { gap: space.md },
  grow: { flexGrow: 1 },
  flex: { flex: 1 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  names: { flexGrow: 1, flexShrink: 1, flexBasis: 130 },
  facts: { gap: space.sm },
  fact: { flexDirection: 'row', gap: space.sm },
  // Lowercase letters sit a little below the middle of the line, so the icon does too.
  factIcon: { justifyContent: 'center', transform: [{ translateY: 1 }] },
  bottom: { flexDirection: 'row', alignItems: 'center' },
});
