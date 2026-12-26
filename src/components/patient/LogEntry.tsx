import { StyleSheet, View } from 'react-native';
import { TriangleAlert } from '@/components/icons';
import { NoteTranslation } from '@/components/note/NoteTranslation';
import { AppText, Avatar, LanguageTag, NoteText, Press, Rail, SyncPill } from '@/components/ui';
import { auditSentence, copy, languageName } from '@/constants/copy';
import { mustShowInFull, needsConfirmation } from '@/lib/facts';
import { firstName, formatTime, withRoom } from '@/lib/format';
import type { ActivityItem, LogItem, NoteItem } from '@/lib/logFilter';
import { color, radius, space, tap } from '@/theme';
import { activityIcon } from './activityIcon';

type Props<T> = { item: T; last?: boolean; onPress: () => void };

// One step of the Central Log: a note in a bubble, or a plain line for something a person did.
// The log is grouped by day, so each step shows only the time.
export const LogEntry = ({ item, ...rest }: Props<LogItem>) =>
  (item.kind === 'note' ? <NoteStep item={item} {...rest} /> : <ActivityStep item={item} {...rest} />);

function NoteStep({ item, last, onPress }: Props<NoteItem>) {
  const { note, patient, handoverOpen } = item;
  return (
    <Rail node={<Avatar name={patient.name} size={40} photoUri={patient.photoUri} />} last={last} waiting={handoverOpen || note.proposals.some(needsConfirmation)}>
      <Press onPress={onPress} accessibilityHint={copy.patients.hint} style={styles.gap}>
        <View style={styles.top}>
          <AppText variant="heading" style={styles.shrink}>{withRoom(patient)}</AppText>
          <AppText variant="caption" tone="muted">{formatTime(item.at)}</AppText>
        </View>
        <NoteText text={note.originalText} language={note.language} numberOfLines={mustShowInFull(note) ? undefined : 3} />
        <View style={styles.meta}>
          <AppText variant="caption" tone="muted">{firstName(item.author)} ·</AppText>
          <LanguageTag label={languageName[note.language]} />
          {note.syncStatus === 'local' ? <SyncPill status="local" /> : null}
        </View>
        {handoverOpen ? (
          <View style={styles.line}>
            <TriangleAlert size={16} strokeWidth={2} color={color.critical} />
            <AppText variant="caption" tone="critical" style={styles.shrink}>
              {copy.status.handoverOpen(item.mine ? copy.common.you : firstName(item.holder))}
            </AppText>
          </View>
        ) : null}
      </Press>
      <NoteTranslation note={note} />
    </Rail>
  );
}

function ActivityStep({ item, last, onPress }: Props<ActivityItem>) {
  const Icon = activityIcon[item.entry.action];
  return (
    <Rail bare node={<View style={styles.icon}><Icon size={20} strokeWidth={2} color={color.muted} /></View>} last={last}>
      <Press onPress={onPress} accessibilityHint={copy.patients.hint} style={styles.activity}>
        <AppText>{auditSentence(item.entry, firstName(item.author), item.patient.name, item.count)}</AppText>
        <AppText variant="caption" tone="muted">{formatTime(item.at)}</AppText>
      </Press>
    </Rail>
  );
}

const styles = StyleSheet.create({
  icon: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: color.wash, alignItems: 'center', justifyContent: 'center' },
  activity: { minHeight: tap.min, justifyContent: 'center' },
  gap: { gap: space.xs },
  top: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: space.sm },
  shrink: { flexShrink: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs },
});
