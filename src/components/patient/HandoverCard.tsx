import { CircleCheck } from 'lucide-react-native';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Card, NoteText, PrimaryButton, TextButton } from '@/components/ui';
import { copy } from '@/constants/copy';
import type { Note, Patient, Proposal } from '@/data/types';
import { pendingFacts } from '@/lib/facts';
import { changesSince, lastAcknowledged, openHandover, sinceForPatient } from '@/lib/handover';
import { firstName, formatStampInline } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { useNurseName } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { showToast } from '@/store/useToast';
import { color, space } from '@/theme';
import { ProposalStatus } from './NoteCard';
import type { ProposalRef } from './NoteSheets';

const LIMIT = 5;
type Row = { note: Note; proposal?: Proposal };
type Props = { patient: Patient; onReview: (ref: ProposalRef) => void; onOverview: () => void };

export function HandoverCard({ patient, onReview, onOverview }: Props) {
  const notes = useAppStore((s) => s.notes);
  const handovers = useAppStore((s) => s.handovers);
  const { acknowledgeHandover, undoAcknowledgeHandover } = useAppStore.getState();
  const nameOf = useNurseName();

  const since = sinceForPatient(handovers, patient.id);
  const waiting = openHandover(handovers, patient.id);
  const done = lastAcknowledged(handovers, patient.id);
  const stillPending = pendingFacts(notes, patient.id).length;
  const { rows, count } = useMemo(() => {
    const changes = changesSince(notes, patient.id, since);
    const list: Row[] = [
      ...changes.flatMap((c) => c.pending.map((proposal) => ({ note: c.note, proposal }))),
      ...changes.flatMap((c) => c.accepted.map((proposal) => ({ note: c.note, proposal }))),
      ...changes.filter((c) => c.note.proposals.length === 0).map((c) => ({ note: c.note })),
    ];
    return { rows: list, count: changes.length };
  }, [notes, patient.id, since]);

  const acknowledge = () => {
    if (!waiting) return;
    acknowledgeHandover(waiting.id);
    haptics.success();
    showToast(copy.patient.acknowledgedToast, () => undoAcknowledgeHandover(waiting.id));
  };

  return (
    <Card style={[styles.card, waiting && styles.waiting]}>
      <View>
        <AppText variant="heading" accessibilityRole="header">{copy.patient.changed}</AppText>
        <AppText variant="caption" tone="muted">
          {since > 0 ? copy.patient.since(formatStampInline(since), count) : copy.patient.allNotes(count)}
        </AppText>
      </View>
      {waiting?.fromId ? (
        <View>
          <AppText variant="bodyStrong">{copy.patient.from(firstName(nameOf(waiting.fromId)))}</AppText>
          {waiting.message ? <AppText>{waiting.message}</AppText> : null}
        </View>
      ) : null}
      {count === 0 ? <AppText>{copy.patient.nothingNew}</AppText> : rows.slice(0, LIMIT).map(({ note, proposal }) => (
        <View key={proposal?.id ?? note.id}>
          <NoteText quoted text={proposal?.text ?? note.originalText} language={note.language} />
          {proposal ? (
            <ProposalStatus proposal={proposal} onReview={() => onReview({ noteId: note.id, proposalId: proposal.id })} />
          ) : null}
        </View>
      ))}
      {rows.length > LIMIT ? <AppText variant="bodyStrong" tone="muted">{copy.patient.seeBelow}</AppText> : null}
      {waiting ? (
        <PrimaryButton label={copy.patient.acknowledge} a11yLabel={copy.patient.acknowledgeLabel(patient.name)} onPress={acknowledge} />
      ) : done?.acknowledgedAt ? (
        <>
          <View style={styles.row}>
            <CircleCheck size={24} strokeWidth={2} color={color.confirmed} />
            <AppText tone="confirmed" style={styles.flex}>
              {copy.patient.acknowledged(firstName(nameOf(done.acknowledgedBy)), formatStampInline(done.acknowledgedAt))}
            </AppText>
          </View>
          {stillPending > 0 ? (
            <View style={styles.row}>
              <AppText style={styles.flex}>{copy.patient.stillPending(stillPending)}</AppText>
              <TextButton label={copy.patient.review} onPress={onOverview} />
            </View>
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  waiting: { backgroundColor: color.brand50, borderLeftWidth: 4, borderLeftColor: color.brand500 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
});
