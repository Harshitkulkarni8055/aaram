import { Keyboard, Mic } from '@/components/icons';
import { StyleSheet, View } from 'react-native';
import { AppText, Avatar, kindOf, LanguageTag, NoteText, Press, Rail, StatusPill, SyncPill } from '@/components/ui';
import { categoryName, copy, languageName } from '@/constants/copy';
import type { Note, Patient, Proposal } from '@/data/types';
import { mustShowInFull, needsConfirmation } from '@/lib/facts';
import { NoteTranslation } from '@/components/note/NoteTranslation';
import { firstName, formatStamp, formatTime, withRoom } from '@/lib/format';
import { color, space, tap } from '@/theme';

type RowProps = { note: Note; patient: Patient; author: string; last?: boolean; onPress: () => void };

export function NoteRow({ note, patient, author, last, onPress }: RowProps) {
  return (
    <Rail node={<Avatar name={patient.name} size={40} photoUri={patient.photoUri} />} last={last} waiting={note.proposals.some(needsConfirmation)}>
      <Press onPress={onPress} style={styles.gap}>
        <View style={styles.top}>
          <AppText variant="heading" style={styles.name}>{withRoom(patient)}</AppText>
          <AppText variant="caption" tone="muted">{formatStamp(note.timestamp)}</AppText>
        </View>
        <NoteText text={note.originalText} language={note.language} numberOfLines={mustShowInFull(note) ? undefined : 2} />
        <Byline note={note} author={author} />
      </Press>
    </Rail>
  );
}

function Byline({ note, author }: { note: Note; author: string }) {
  return (
    <View style={styles.byline}>
      <AppText variant="caption" tone="muted">{author} ·</AppText>
      <LanguageTag label={languageName[note.language]} />
    </View>
  );
}

export function SourceKind({ source }: { source: Note['source'] }) {
  const Icon = source === 'voice' ? Mic : Keyboard;
  return (
    <View style={styles.source}>
      <Icon size={16} strokeWidth={2} color={color.muted} />
      <AppText variant="caption" tone="muted">{source === 'voice' ? copy.common.voice : copy.common.typed}</AppText>
    </View>
  );
}

export const proposalLabel = (p: Proposal) =>
  p.needsManualCategory ? copy.common.categoryNeeded : categoryName[p.category];

export function ProposalStatus({ proposal, onReview }: { proposal: Proposal; onReview?: () => void }) {
  const kind = kindOf(proposal.status);
  const pill = <StatusPill kind={kind} label={`${proposalLabel(proposal)} · ${copy.status[kind]}`} />;
  if (proposal.status !== 'pending' || !onReview) return <View style={styles.fixedChip}>{pill}</View>;
  return (
    <Press onPress={onReview} accessibilityLabel={copy.patient.reviewLabel(proposalLabel(proposal), proposal.text)} style={styles.chip}>
      {pill}
    </Press>
  );
}

type FullProps = { note: Note; author: string; last: boolean; onReview?: (proposalId: string) => void };

export function FullNoteRow({ note, author, last, onReview }: FullProps) {
  return (
    <Rail node={<Avatar name={author} size={40} />} last={last} waiting={note.proposals.some((p) => p.status === 'pending')}>
      <View style={styles.gap}>
        <View style={styles.top}>
          <AppText variant="heading" style={styles.name}>{firstName(author)}</AppText>
          <AppText variant="caption" tone="muted">{formatTime(note.timestamp)}</AppText>
        </View>
        <NoteText text={note.originalText} language={note.language} />
        <View style={styles.meta}>
          <SourceKind source={note.source} />
          <LanguageTag label={languageName[note.language]} />
          {note.syncStatus === 'local' ? <SyncPill status="local" /> : null}
        </View>
        <NoteTranslation note={note} />
        {note.proposals.length > 0 ? (
          <View style={styles.statuses}>
            {note.proposals.map((p) => <ProposalStatus key={p.id} proposal={p} onReview={onReview && (() => onReview(p.id))} />)}
          </View>
        ) : null}
      </View>
    </Rail>
  );
}

const styles = StyleSheet.create({
  gap: { gap: space.xs },
  statuses: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm },
  top: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: space.sm },
  name: { flexShrink: 1 },
  byline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.xs },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  source: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  fixedChip: { paddingVertical: space.xs },
  chip: { minHeight: tap.min, justifyContent: 'center', alignItems: 'flex-start' },
});
