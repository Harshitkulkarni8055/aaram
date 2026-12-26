import { errorMessage, SERVER } from '@/api/client';
import { advanceHandover } from '@/api/server';
import { CircleCheck } from '@/components/icons';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, AskSheet, HeadedCard, NoteText, PrimaryButton, Rail, TextButton } from '@/components/ui';
import { copy } from '@/constants/copy';
import type { Note, Patient, Proposal } from '@/data/types';
import { pendingFacts } from '@/lib/facts';
import { canReject, changesSince, lastAcknowledged, openHandover, sinceForPatient } from '@/lib/handover';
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
type Props = { patient: Patient; canEdit: boolean; onReview: (ref: ProposalRef) => void; onOverview: () => void };

export function HandoverCard({ patient, canEdit, onReview, onOverview }: Props) {
  const notes = useAppStore((s) => s.notes);
  const handovers = useAppStore((s) => s.handovers);
  const nurseId = useAppStore((s) => s.currentNurseId);
  const [rejecting, setRejecting] = useState(false);
  const { acknowledgeHandover, undoAcknowledgeHandover, rejectHandover } = useAppStore.getState();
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

  const shown = rows.slice(0, LIMIT);

  const acknowledge = async () => {
    if (!waiting) return;
    if (SERVER) {
      try {
        await advanceHandover(patient.id, waiting.id, 'acknowledge');
        haptics.success();
        showToast(copy.patient.acknowledgedToast);
      } catch (e) {
        showToast(errorMessage(e));
      }
      return;
    }
    acknowledgeHandover(waiting.id);
    haptics.success();
    showToast(copy.patient.acknowledgedToast, () => undoAcknowledgeHandover(waiting.id));
  };

  const sender = firstName(nameOf(waiting?.fromId ?? null));
  const reject = () => {
    setRejecting(false);
    if (!waiting || !rejectHandover(waiting.id)) return;
    haptics.success();
    showToast(copy.patient.rejectedToast(firstName(patient.name), sender));
  };

  return (
    <HeadedCard
      tint={waiting ? color.highlight : color.soft}
      head={(
        <>
          <View>
            <AppText variant="title" accessibilityRole="header">{copy.patient.changed}</AppText>
            <AppText>{since > 0 ? copy.patient.since(formatStampInline(since), count) : copy.patient.allNotes(count)}</AppText>
          </View>
          {waiting?.fromId ? (
            <View>
              <AppText variant="bodyStrong">{waiting.returned ? copy.patient.returnedBy(sender) : copy.patient.from(sender)}</AppText>
              {waiting.message ? <AppText>{waiting.message}</AppText> : null}
            </View>
          ) : null}
          {!waiting && done?.acknowledgedAt ? (
            <View style={styles.row}>
              <CircleCheck size={24} strokeWidth={2} color={color.confirmed} />
              <AppText tone="confirmed" style={styles.flex}>
                {copy.patient.acknowledged(firstName(nameOf(done.acknowledgedBy)), formatStampInline(done.acknowledgedAt))}
              </AppText>
            </View>
          ) : null}
        </>
      )}
    >
      {count === 0 ? <AppText>{copy.patient.nothingNew}</AppText> : (
        <View>
          {shown.map(({ note, proposal }, i) => (
            <Rail key={proposal?.id ?? note.id} last={i === shown.length - 1} waiting={proposal?.status === 'pending'}>
              <NoteText text={proposal?.text ?? note.originalText} language={note.language} />
              {proposal ? (
                <ProposalStatus proposal={proposal} onReview={canEdit ? () => onReview({ noteId: note.id, proposalId: proposal.id }) : undefined} />
              ) : null}
            </Rail>
          ))}
        </View>
      )}
      {rows.length > LIMIT ? <AppText variant="bodyStrong" tone="muted">{copy.patient.seeBelow}</AppText> : null}
      {waiting && canEdit ? (
        <View>
          <PrimaryButton label={copy.patient.acknowledge} a11yLabel={copy.patient.acknowledgeLabel(patient.name)} onPress={acknowledge} />
          {!SERVER && canReject(waiting, nurseId) ? (
            <TextButton small tone="muted" label={copy.patient.reject} a11yLabel={copy.patient.rejectLabel(patient.name)} onPress={() => setRejecting(true)} />
          ) : null}
        </View>
      ) : null}
      <AskSheet
        visible={rejecting}
        title={copy.patient.rejectTitle}
        body={copy.patient.rejectBody(firstName(patient.name), sender)}
        keepLabel={copy.patient.keepHandover}
        actionLabel={copy.patient.reject}
        onKeep={() => setRejecting(false)}
        onAction={reject}
      />
      {canEdit && !waiting && done?.acknowledgedAt && stillPending > 0 ? (
        <View style={styles.row}>
          <AppText style={styles.flex}>{copy.patient.stillPending(stillPending)}</AppText>
          <TextButton label={copy.patient.review} onPress={onOverview} />
        </View>
      ) : null}
    </HeadedCard>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
});
