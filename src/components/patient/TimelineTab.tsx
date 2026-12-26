import { ChevronDown, ChevronUp, NotebookPen } from '@/components/icons';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Card, EmptyState, Press, SectionTitle } from '@/components/ui';
import { copy } from '@/constants/copy';
import type { Patient } from '@/data/types';
import { firstName, formatStampInline, groupByDay } from '@/lib/format';
import { useNurseName } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { color, space, tap } from '@/theme';
import { HandoverCard } from './HandoverCard';
import { FullNoteRow } from './NoteCard';
import { ConfirmSheet, type ProposalRef } from './NoteSheets';

export function TimelineTab({ patient, canEdit, onOverview }: { patient: Patient; canEdit: boolean; onOverview: () => void }) {
  const notes = useAppStore((s) => s.notes);
  const handovers = useAppStore((s) => s.handovers);
  const nameOf = useNurseName();
  const [confirming, setConfirming] = useState<ProposalRef | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const groups = useMemo(() => {
    const mine = notes.filter((n) => n.patientId === patient.id).sort((a, b) => b.timestamp - a.timestamp);
    return groupByDay(mine, (n) => n.timestamp);
  }, [notes, patient.id]);
  const history = useMemo(
    () => handovers.filter((h) => h.patientId === patient.id).sort((a, b) => b.shiftEndAt - a.shiftEndAt),
    [handovers, patient.id],
  );
  const HistoryIcon = historyOpen ? ChevronUp : ChevronDown;

  return (
    <View style={styles.sections}>
      <HandoverCard patient={patient} canEdit={canEdit} onReview={setConfirming} onOverview={onOverview} />
      {groups.length === 0 ? <EmptyState icon={NotebookPen} title={copy.patient.noNotes(firstName(patient.name))} /> : null}
      {groups.map((g) => (
        <View key={g.title} style={styles.gap}>
          <SectionTitle>{g.title}</SectionTitle>
          <View>
            {g.data.map((n, i) => (
              <FullNoteRow key={n.id} last={i === g.data.length - 1} note={n} author={nameOf(n.authorId)} onReview={canEdit ? (proposalId) => setConfirming({ noteId: n.id, proposalId }) : undefined} />
            ))}
          </View>
        </View>
      ))}
      <View>
        <Press onPress={() => setHistoryOpen(!historyOpen)} accessibilityState={{ expanded: historyOpen }} style={styles.history}>
          <AppText variant="heading" style={styles.flex}>{copy.patient.history}</AppText>
          <HistoryIcon size={24} strokeWidth={2} color={color.muted} />
        </Press>
        {historyOpen ? (
          <Card style={styles.gap}>
            {history.map((h) => (
              <AppText key={h.id}>
                {h.acknowledgedBy
                  ? copy.patient.historyDone(formatStampInline(h.shiftEndAt), firstName(nameOf(h.acknowledgedBy)))
                  : h.rejectedBy
                    ? copy.patient.historyRejected(formatStampInline(h.shiftEndAt), firstName(nameOf(h.rejectedBy)))
                    : copy.patient.historyOpen(formatStampInline(h.shiftEndAt))}
              </AppText>
            ))}
          </Card>
        ) : null}
      </View>
      <ConfirmSheet target={confirming} onClose={() => setConfirming(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  sections: { gap: space.xxl },
  gap: { gap: space.lg },
  flex: { flex: 1 },
  history: { flexDirection: 'row', alignItems: 'center', minHeight: tap.min },
});
