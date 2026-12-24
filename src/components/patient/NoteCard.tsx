import { Keyboard, Mic } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { AppText, Card, cardStyle, kindOf, LanguageTag, NoteText, Press, StatusPill, SyncPill } from '@/components/ui';
import { categoryName, copy, languageName } from '@/constants/copy';
import type { Note, Patient, Proposal } from '@/data/types';
import { mustShowInFull } from '@/lib/facts';
import { firstName, formatStamp } from '@/lib/format';
import { color, space, tap } from '@/theme';

type CompactProps = { note: Note; patient: Patient; author: string; onPress: () => void };

export function CompactNoteCard({ note, patient, author, onPress }: CompactProps) {
  return (
    <Press onPress={onPress} style={[cardStyle(), styles.gap]}>
      <View style={styles.top}>
        <AppText variant="bodyStrong" style={styles.name}>{patient.name} · {patient.bedId}</AppText>
        <AppText variant="caption" tone="muted">{formatStamp(note.timestamp)}</AppText>
      </View>
      <NoteText quoted text={note.originalText} language={note.language} numberOfLines={mustShowInFull(note) ? undefined : 2} />
      <Byline note={note} author={author} />
    </Press>
  );
}

function Byline({ note, author, time }: { note: Note; author: string; time?: string }) {
  return (
    <View style={styles.byline}>
      <AppText variant="caption" tone="muted">{[author, time].filter(Boolean).join(' · ')} ·</AppText>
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

export function ProposalStatus({ proposal, onReview }: { proposal: Proposal; onReview: () => void }) {
  const kind = kindOf(proposal.status);
  const pill = <StatusPill kind={kind} label={`${proposalLabel(proposal)} · ${copy.status[kind]}`} />;
  if (proposal.status !== 'pending') return <View style={styles.fixedChip}>{pill}</View>;
  return (
    <Press onPress={onReview} accessibilityLabel={copy.patient.reviewLabel(proposalLabel(proposal), proposal.text)} style={styles.chip}>
      {pill}
    </Press>
  );
}

type FullProps = { note: Note; author: string; onReview: (proposalId: string) => void };

export function FullNoteCard({ note, author, onReview }: FullProps) {
  return (
    <Card style={styles.gap}>
      <Byline note={note} author={firstName(author)} time={formatStamp(note.timestamp)} />
      <NoteText text={note.originalText} language={note.language} />
      <View style={styles.meta}>
        <SourceKind source={note.source} />
        <SyncPill status={note.syncStatus} />
      </View>
      {note.proposals.length > 0 ? (
        <View>
          {note.proposals.map((p) => <ProposalStatus key={p.id} proposal={p} onReview={() => onReview(p.id)} />)}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  gap: { gap: space.sm },
  top: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: space.sm },
  name: { flexShrink: 1 },
  byline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.xs },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  source: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  fixedChip: { paddingVertical: space.xs },
  chip: { minHeight: tap.min, justifyContent: 'center', alignItems: 'flex-start' },
});
