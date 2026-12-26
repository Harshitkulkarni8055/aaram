import { useState } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { ChevronDown, ChevronUp } from '@/components/icons';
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
    <View style={styles.card}>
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
      </Press>
      {facts.length === 0 ? <AppText tone="muted">{copy.patients.noPreferences}</AppText> : null}
      {avoid.length > 0 ? <FactBlock category="avoid" facts={avoid} onPress={onPress} /> : null}
      {likes.length > 0 ? <FactBlock category="preference" facts={likes} onPress={onPress} /> : null}
      <AppText variant="caption" tone="muted">{updated}</AppText>
    </View>
  );
}

const RECENT = 2; // a longer list of avoids or likes shows only these until it is opened

type BlockProps = {
  category: 'avoid' | 'preference' | 'care_need'; facts: Fact[];
  onOpen?: (fact: Fact) => void; // each fact opens on its own
  onPress?: () => void; // the whole block is one button, unless it has more to unfold
};
const blockTitle = { avoid: categoryName.avoid, preference: copy.patients.likes, care_need: copy.patient.careNeeds };

// What to avoid is on solid black, so it is read first. The title is a label, never part of the note.
// Facts arrive newest first. The title always says how many there are when some are folded away.
export function FactBlock({ category, facts, onOpen, onPress }: BlockProps) {
  const { icon: Icon, mark } = categoryLook[category];
  const [open, setOpen] = useState(false);
  const solid = category === 'avoid';
  const ink = solid ? color.onDark : color.ink;
  const folds = category !== 'care_need' && facts.length > RECENT;
  const shown = folds && !open ? facts.slice(0, RECENT) : facts;
  const Arrow = open ? ChevronUp : ChevronDown;
  const toggle = () => setOpen(!open);
  const box = [styles.block, solid && styles.solid, !!onOpen && styles.tight];

  const title = (
    <>
      <Icon size={20} strokeWidth={2} color={mark} />
      <AppText variant="heading" style={[styles.titleText, { color: ink }]}>{blockTitle[category]}</AppText>
      {folds ? (
        <>
          <AppText variant="bodyStrong" style={{ color: ink }}>{open ? copy.patients.showLess : copy.patients.showAll(facts.length)}</AppText>
          <Arrow size={20} strokeWidth={2} color={ink} />
        </>
      ) : null}
    </>
  );
  const body = (
    <>
      {folds ? null : <View style={styles.watermark}><Icon size={96} strokeWidth={1.5} color={solid ? color.navPressed : color.watermark} /></View>}
      {onOpen && folds ? (
        <Press onPress={toggle} accessibilityState={{ expanded: open }} style={[styles.blockTitle, styles.toggle]}>{title}</Press>
      ) : (
        <View style={styles.blockTitle} accessible={!!onOpen} accessibilityRole={onOpen ? 'header' : undefined}>{title}</View>
      )}
      {shown.map((f) => {
        const note = <NoteText text={f.proposal.text} language={f.note.language} style={{ color: ink }} />;
        return onOpen ? (
          <Press key={f.proposal.id} onPress={() => onOpen(f)} accessibilityHint={copy.patient.viewSource} style={styles.open}>{note}</Press>
        ) : <View key={f.proposal.id}>{note}</View>;
      })}
    </>
  );

  if (onOpen) return <View style={box}>{body}</View>;
  return folds
    ? <Press onPress={toggle} accessibilityState={{ expanded: open }} style={box}>{body}</Press>
    : <Press onPress={onPress} accessibilityHint={copy.patients.hint} style={box}>{body}</Press>;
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
  titleText: { flex: 1 },
  toggle: { minHeight: tap.min },
});
