import { StyleSheet, View } from 'react-native';
import { AppText, Avatar, cardStyle, categoryLook, Chevron, Divider, NoteText, Press, TodoPill } from '@/components/ui';
import { copy } from '@/constants/copy';
import type { Note, Patient } from '@/data/types';
import type { Fact } from '@/lib/facts';
import { bedLabel, firstName, formatStampInline } from '@/lib/format';
import { space } from '@/theme';

type CompactProps = { patient: Patient; todo: number; onPress: () => void };

export function CompactPatientCard({ patient, todo, onPress }: CompactProps) {
  return (
    <Press
      onPress={onPress}
      accessibilityLabel={copy.home.patientLabel(patient.name, bedLabel(patient.bedId).toLowerCase(), todo)}
      style={[cardStyle(), styles.compact]}
    >
      <Avatar name={patient.name} size={48} photoUri={patient.photoUri} />
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{firstName(patient.name)}</AppText>
        <AppText tone="muted">{patient.bedId}</AppText>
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
      accessibilityLabel={`${copy.home.patientLabel(patient.name, bedLabel(patient.bedId).toLowerCase(), todo)} ${updated}`}
      accessibilityHint={copy.patients.hint}
      style={cardStyle()}
    >
      <View style={styles.top}>
        <Avatar name={patient.name} size={56} photoUri={patient.photoUri} />
        <View style={styles.names}>
          <AppText variant="heading">{patient.name}</AppText>
          <AppText tone="muted">
            {copy.common.bed(patient.bedId)}{patient.isDementia ? ` · ${copy.common.dementia}` : ''}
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

export function FactLine({ fact }: { fact: Fact }) {
  const { icon: Icon, fg } = categoryLook[fact.proposal.category];
  return (
    <View style={styles.fact}>
      <Icon size={24} strokeWidth={2} color={fg} />
      <NoteText text={fact.proposal.text} language={fact.note.language} style={styles.flex} />
    </View>
  );
}

const styles = StyleSheet.create({
  compact: { width: 156, gap: space.sm, padding: space.md },
  flex: { flex: 1 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  names: { flexGrow: 1, flexShrink: 1, flexBasis: 130 },
  facts: { gap: space.sm },
  fact: { flexDirection: 'row', gap: space.sm },
  bottom: { flexDirection: 'row', alignItems: 'center' },
});
