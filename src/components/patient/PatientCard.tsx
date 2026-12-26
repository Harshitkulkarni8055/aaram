import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { AppText, ProgressAvatar, cardStyle, categoryLook, NoteText, Press, TodoPill } from '@/components/ui';
import { categoryName, copy } from '@/constants/copy';
import type { Note, Patient } from '@/data/types';
import type { Fact } from '@/lib/facts';
import { firstName, formatStampInline, withRoom } from '@/lib/format';
import { color, radius, space, tap } from '@/theme';

type CompactProps = { patient: Patient; done: number; todo: number; onPress: () => void };
type TileProps = CompactProps & { style?: StyleProp<ViewStyle> };

export function CompactPatientCard({ patient, done, todo, onPress, style }: TileProps) {
  return (
    <Press
      onPress={onPress}
      accessibilityLabel={copy.home.patientLabel(withRoom(patient), todo)}
      style={[cardStyle(), styles.compact, todo > 0 && styles.waiting, style]}
    >
      <ProgressAvatar done={done} todo={todo} name={patient.name} size={60} photoUri={patient.photoUri} />
      <View style={styles.grow}>
        <AppText variant="section">{firstName(patient.name)}</AppText>
        <AppText tone="muted">{patient.room ?? copy.patient.age(patient.age)}</AppText>
      </View>
      <View style={todo > 0 ? styles.pill : null}><TodoPill count={todo} /></View>
    </Press>
  );
}

type Props = CompactProps & { facts: Fact[]; latest?: Note; author: string };

export function PatientCard({ patient, done, todo, facts, latest, author, onPress }: Props) {
  const updated = latest ? copy.patients.updated(formatStampInline(latest.timestamp), firstName(author)) : '';
  const avoid = facts.filter((f) => f.proposal.category === 'avoid');
  const likes = facts.filter((f) => f.proposal.category !== 'avoid');
  return (
    <Press
      onPress={onPress}
      accessibilityLabel={`${copy.home.patientLabel(withRoom(patient), todo)} ${updated}`}
      accessibilityHint={copy.patients.hint}
      style={styles.card}
    >
      <View style={styles.top}>
        <ProgressAvatar done={done} todo={todo} name={patient.name} size={60} photoUri={patient.photoUri} />
        <View style={styles.names}>
          <AppText variant="title">{patient.name}</AppText>
          <AppText tone="muted">
            {[copy.patient.age(patient.age), patient.isDementia ? copy.common.dementia : null, patient.room].filter(Boolean).join(' · ')}
          </AppText>
        </View>
      </View>
      {todo > 0 ? <TodoPill count={todo} /> : null}
      {facts.length === 0 ? <AppText tone="muted">{copy.patients.noPreferences}</AppText> : null}
      {avoid.length > 0 ? <FactBlock category="avoid" facts={avoid} /> : null}
      {likes.length > 0 ? <FactBlock category="preference" facts={likes} /> : null}
      <AppText variant="caption" tone="muted">{updated}</AppText>
    </Press>
  );
}

type BlockProps = { category: 'avoid' | 'preference' | 'care_need'; facts: Fact[]; onOpen?: (fact: Fact) => void };
const blockTitle = { avoid: categoryName.avoid, preference: copy.patients.likes, care_need: copy.patient.careNeeds };

// What to avoid is on solid black, so it is read first. The title is a label, never part of the note.
export function FactBlock({ category, facts, onOpen }: BlockProps) {
  const { icon: Icon, mark } = categoryLook[category];
  const solid = category === 'avoid';
  const ink = solid ? color.onDark : color.ink;
  return (
    <View style={[styles.block, solid && styles.solid, !!onOpen && styles.tight]}>
      <View style={styles.watermark}><Icon size={96} strokeWidth={1.5} color={solid ? color.navPressed : color.watermark} /></View>
      <View style={styles.blockTitle} accessible={!!onOpen} accessibilityRole={onOpen ? 'header' : undefined}>
        <Icon size={20} strokeWidth={2} color={mark} />
        <AppText variant="heading" style={{ color: ink }}>{blockTitle[category]}</AppText>
      </View>
      {facts.map((f) => {
        const note = <NoteText text={f.proposal.text} language={f.note.language} style={{ color: ink }} />;
        return onOpen ? (
          <Press key={f.proposal.id} onPress={() => onOpen(f)} accessibilityHint={copy.patient.viewSource} style={styles.open}>{note}</Press>
        ) : <View key={f.proposal.id}>{note}</View>;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  compact: { gap: space.md },
  pill: { alignSelf: 'flex-start', borderRadius: radius.pill, borderWidth: 1, borderColor: color.accent },
  waiting: { backgroundColor: color.pendingBg, borderColor: color.pendingBg },
  grow: { flexGrow: 1 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.lg },
  names: { flexGrow: 1, flexShrink: 1, flexBasis: 130 },
  open: { minHeight: tap.min, justifyContent: 'center' },
  card: { gap: space.md },
  block: { gap: space.sm, padding: space.lg, borderRadius: radius.md, backgroundColor: color.surface, overflow: 'hidden' },
  watermark: { position: 'absolute', right: -16, top: -12, opacity: 0.6 },
  tight: { gap: 0, paddingBottom: space.sm }, // the rows are 48 high already
  solid: { backgroundColor: color.primary },
  blockTitle: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
