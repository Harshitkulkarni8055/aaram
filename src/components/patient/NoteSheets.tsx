import { useState } from 'react';
import { errorMessage, SERVER } from '@/api/client';
import { decideFact } from '@/api/server';
import { StyleSheet, View } from 'react-native';
import {
  AppText, BottomSheet, CategoryChip, CategoryPicker, InfoNote, LanguageTag, NoteText, PrimaryButton, SecondaryButton, TextButton,
} from '@/components/ui';
import { TriangleAlert } from '@/components/icons';
import { categoryName, copy, languageName } from '@/constants/copy';
import type { Category, Note, Proposal } from '@/data/types';
import { formatFull, withRoom } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { useNurseName } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { showToast } from '@/store/useToast';
import { color, radius, space } from '@/theme';
import { SourceKind } from './NoteCard';

export type ProposalRef = { noteId: string; proposalId: string };
type SheetProps = { target: ProposalRef | null; onClose: () => void };

function useTarget(target: ProposalRef | null) {
  const notes = useAppStore((s) => s.notes);
  const patients = useAppStore((s) => s.patients);
  const note = notes.find((n) => n.id === target?.noteId);
  const proposal = note?.proposals.find((p) => p.id === target?.proposalId);
  const patient = patients.find((p) => p.id === note?.patientId);
  return note && proposal && patient ? { note, proposal, patient } : null;
}

function SourceNote({ note, proposal }: { note: Note; proposal: Proposal }) {
  const nameOf = useNurseName();
  return (
    <View style={styles.source}>
      <AppText variant="caption" tone="muted">{copy.sheet.source}</AppText>
      <NoteText text={note.originalText} language={note.language} highlight={proposal.excerpt ?? proposal.text} />
      <AppText variant="caption" tone="muted">{copy.recordedBy(nameOf(note.authorId), formatFull(note.timestamp))}</AppText>
    </View>
  );
}

export function ConfirmSheet({ target, onClose }: SheetProps) {
  const found = useTarget(target);
  if (!found) return null;
  return <ConfirmBody key={found.proposal.id} {...found} onClose={onClose} />;
}

type BodyProps = NonNullable<ReturnType<typeof useTarget>> & { onClose: () => void };

function ConfirmBody({ note, proposal, patient, onClose }: BodyProps) {
  const [chosen, setChosen] = useState<Category | null>(null);
  const { decideProposal, setProposalCategory } = useAppStore.getState();
  const category = chosen ?? proposal.category;
  const needsChoice = proposal.needsManualCategory;
  const [busy, setBusy] = useState(false);
  const decideOnServer = async (accept: boolean) => {
    setBusy(true);
    try {
      await decideFact(note.patientId, proposal, accept);
      haptics.success();
      showToast(accept ? copy.sheet.confirmed : copy.sheet.rejected);
    } catch (e) {
      showToast(errorMessage(e));
    }
    onClose();
  };
  const undo = () => decideProposal(note.id, proposal.id, 'pending');

  const confirm = () => {
    if (SERVER) return void decideOnServer(true);
    if (needsChoice && chosen) setProposalCategory(note.id, proposal.id, chosen);
    decideProposal(note.id, proposal.id, 'accepted');
    haptics.success();
    onClose();
    showToast(copy.sheet.confirmed, undo);
  };
  const reject = () => {
    if (SERVER) return void decideOnServer(false);
    decideProposal(note.id, proposal.id, 'rejected');
    haptics.select();
    onClose();
    showToast(copy.sheet.rejected, undo);
  };

  return (
    <BottomSheet
      visible
      title={copy.sheet.title}
      onClose={onClose}
      footer={(
        <>
          <PrimaryButton label={busy ? copy.sheet.saving : proposal.conflict ? copy.sheet.replace : copy.common.confirm} onPress={confirm} disabled={busy || (needsChoice && !chosen)} />
          <SecondaryButton label={copy.common.notCorrect} onPress={reject} disabled={busy} />
          <TextButton label={copy.sheet.later} onPress={onClose} />
        </>
      )}
    >
      <AppText tone="muted">{withRoom(patient)}</AppText>
      <CategoryChip category={category} needsCategory={needsChoice && !chosen} />
      <NoteText strong quoted={!proposal.excerpt} text={proposal.text} language={note.language} />
      {proposal.conflict ? <InfoNote icon={TriangleAlert} text={copy.sheet.conflict(proposal.conflict.text, categoryName[proposal.conflict.category])} /> : null}
      <SourceNote note={note} proposal={proposal} />
      {category === 'medication' ? <InfoNote text={copy.dosing} /> : null}
      {needsChoice ? (
        <View style={styles.choose}>
          <AppText variant="bodyStrong">{copy.common.chooseCategory}</AppText>
          <CategoryPicker value={chosen} onChange={setChosen} />
        </View>
      ) : null}
    </BottomSheet>
  );
}

export function SourceSheet({ target, onClose }: SheetProps) {
  const found = useTarget(target);
  const nameOf = useNurseName();
  if (!found) return null;
  const { note, proposal, patient } = found;
  return (
    <BottomSheet visible title={copy.sheet.source} onClose={onClose} footer={<PrimaryButton label={copy.common.close} onPress={onClose} />}>
      <AppText tone="muted">{withRoom(patient)}</AppText>
      <NoteText text={note.originalText} language={note.language} highlight={proposal.excerpt ?? proposal.text} />
      <AppText tone="muted">{copy.recordedBy(nameOf(note.authorId), formatFull(note.timestamp))}</AppText>
      <View style={styles.row}>
        <LanguageTag label={languageName[note.language]} />
        <SourceKind source={note.source} />
      </View>
      {proposal.decidedAt !== null && proposal.status === 'accepted' ? (
        <AppText tone="muted">{copy.confirmedBy(nameOf(proposal.decidedBy), formatFull(proposal.decidedAt))}</AppText>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  source: { gap: space.xs, padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: color.border, backgroundColor: color.wash },
  choose: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
