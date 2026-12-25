import { Clock } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText, Card, CategoryChip, Divider, InfoNote, NoteText, Press, PrimaryButton, SectionTitle, StatusPill, TextButton,
} from '@/components/ui';
import { copy } from '@/constants/copy';
import type { Patient } from '@/data/types';
import { confirmedFacts, type Fact, medicalFirst, pendingFacts } from '@/lib/facts';
import { firstName, formatFull, formatStampInline } from '@/lib/format';
import { useNurseName } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { color, space, tap } from '@/theme';
import { proposalLabel } from './NoteCard';
import { ConfirmSheet, type ProposalRef, SourceSheet } from './NoteSheets';
import { FactLine } from './PatientCard';

const refOf = (f: Fact): ProposalRef => ({ noteId: f.note.id, proposalId: f.proposal.id });

export function OverviewTab({ patient }: { patient: Patient }) {
  const notes = useAppStore((s) => s.notes);
  const nameOf = useNurseName();
  const [confirming, setConfirming] = useState<ProposalRef | null>(null);
  const [source, setSource] = useState<ProposalRef | null>(null);

  const { pending, medical, preferences, care } = useMemo(() => ({
    pending: pendingFacts(notes, patient.id),
    medical: confirmedFacts(notes, patient.id, ['allergy', 'medication']).sort((a, b) => medicalFirst(a.proposal, b.proposal)),
    preferences: confirmedFacts(notes, patient.id, ['preference', 'avoid']),
    care: confirmedFacts(notes, patient.id, ['care_need']),
  }), [notes, patient.id]);
  const showDosing = [...pending, ...medical].some((f) => f.proposal.category === 'medication');

  const factCard = (facts: Fact[]) => (
    <Card style={styles.tight}>
      {facts.map((f, i) => (
        <View key={f.proposal.id}>
          {i > 0 ? <View style={styles.line} /> : null}
          <Press onPress={() => setSource(refOf(f))} accessibilityHint={copy.patient.viewSource} style={styles.factRow}>
            <FactLine fact={f} />
          </Press>
        </View>
      ))}
    </Card>
  );

  return (
    <View style={styles.sections}>
      {pending.length > 0 ? (
        <Card style={styles.pending}>
          <View style={styles.row}>
            <Clock size={24} strokeWidth={2} color={color.pending} />
            <AppText variant="heading" tone="pending" accessibilityRole="header" style={styles.flex}>{copy.status.pending}</AppText>
            <AppText variant="heading" tone="pending">{pending.length}</AppText>
          </View>
          {pending.map((f) => (
            <View key={f.proposal.id} style={styles.gap}>
              <NoteText strong quoted text={f.proposal.text} language={f.note.language} />
              <AppText variant="caption">
                {proposalLabel(f.proposal)} · {firstName(nameOf(f.note.authorId))}, {formatStampInline(f.note.timestamp)}
              </AppText>
              <PrimaryButton
                label={copy.patient.review}
                a11yLabel={copy.patient.reviewLabel(proposalLabel(f.proposal), f.proposal.text)}
                height={tap.min}
                onPress={() => setConfirming(refOf(f))}
              />
            </View>
          ))}
        </Card>
      ) : null}

      <View style={styles.gap}>
        <SectionTitle>{copy.patient.medical}</SectionTitle>
        {medical.length === 0 ? <AppText tone="muted">{copy.patient.noMedical}</AppText> : medical.map((f) => (
          <Card key={f.proposal.id} style={styles.gap}>
            <View style={styles.wrap}>
              <StatusPill kind="confirmed" label={copy.status.confirmed} />
              <CategoryChip category={f.proposal.category} />
            </View>
            <NoteText strong quoted text={f.proposal.text} language={f.note.language} />
            {f.proposal.category === 'medication' ? (
              <AppText tone="muted">{copy.recordedBy(firstName(nameOf(f.note.authorId)), formatFull(f.note.timestamp))}</AppText>
            ) : null}
            <AppText variant="caption" tone="muted">
              {copy.confirmedBy(firstName(nameOf(f.proposal.decidedBy)), formatFull(f.proposal.decidedAt ?? f.note.timestamp))}
            </AppText>
            <TextButton label={copy.patient.viewSource} onPress={() => setSource(refOf(f))} style={styles.link} />
          </Card>
        ))}
        {showDosing ? <InfoNote text={copy.dosing} /> : null}
      </View>

      <View style={styles.gap}>
        <SectionTitle>{copy.patient.preferences}</SectionTitle>
        {preferences.length === 0 ? <AppText tone="muted">{copy.patient.noPreferences}</AppText> : factCard(preferences)}
      </View>

      {care.length > 0 ? (
        <View style={styles.gap}>
          <SectionTitle>{copy.patient.careNeeds}</SectionTitle>
          {factCard(care)}
        </View>
      ) : null}

      <View style={styles.gap}>
        <SectionTitle>{copy.patient.communication}</SectionTitle>
        {patient.communicationNeeds.length === 0 ? <AppText tone="muted">{copy.patient.noCommunication}</AppText> : (
          <Card>
            {patient.communicationNeeds.map((line, i) => (
              <View key={line}>{i > 0 ? <Divider /> : null}<AppText>{line}</AppText></View>
            ))}
          </Card>
        )}
      </View>

      <ConfirmSheet target={confirming} onClose={() => setConfirming(null)} />
      <SourceSheet target={source} onClose={() => setSource(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  sections: { gap: space.xxl },
  gap: { gap: space.sm },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pending: { backgroundColor: color.pendingBg, gap: space.lg },
  tight: { paddingVertical: space.xs },
  factRow: { minHeight: tap.min, justifyContent: 'center', paddingVertical: space.sm },
  line: { height: 1, backgroundColor: color.border },
  link: { alignSelf: 'flex-start', marginLeft: -space.xs },
});
