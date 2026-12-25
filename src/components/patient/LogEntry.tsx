import { Lock, TriangleAlert } from '@/components/icons';
import { StyleSheet, View } from 'react-native';
import { AppText, Avatar, LanguageTag, NoteText, Press, Rail, SyncPill } from '@/components/ui';
import { copy, languageName } from '@/constants/copy';
import { mustShowInFull, needsConfirmation } from '@/lib/facts';
import { firstName, formatStamp, formatTime, maskedName, withRoom } from '@/lib/format';
import type { LogItem } from '@/lib/logFilter';
import { color, radius, space } from '@/theme';
import { AskHandover } from './AskHandover';

export function LogEntry({ item, last = false, dated = false, onPress }: { item: LogItem; last?: boolean; dated?: boolean; onPress: () => void }) {
  const { note, patient, restricted, handoverOpen } = item;
  const author = firstName(item.author);
  const holder = firstName(item.holder);
  const time = dated ? formatStamp(note.timestamp) : formatTime(note.timestamp); // the log is already grouped by day
  const body = (
    <>
      <View style={styles.top}>
        <AppText variant="heading" style={styles.shrink}>
          {restricted ? maskedName(patient) : withRoom(patient)}
        </AppText>
        <AppText variant="caption" tone="muted">{time}</AppText>
      </View>
      {restricted ? (
        <AppText tone="muted">{copy.restricted(holder)}</AppText>
      ) : (
        <NoteText text={note.originalText} language={note.language} numberOfLines={mustShowInFull(note) ? undefined : 3} />
      )}
      <View style={styles.meta}>
        <AppText variant="caption" tone="muted">{author} ·</AppText>
        <LanguageTag label={languageName[note.language]} />
        {note.syncStatus === 'local' ? <SyncPill status="local" /> : null}
      </View>
      {handoverOpen ? (
        <View style={styles.line}>
          <TriangleAlert size={16} strokeWidth={2} color={color.critical} />
          <AppText variant="caption" tone="critical" style={styles.shrink}>{copy.status.handoverOpen(item.restricted ? holder : copy.common.you)}</AppText>
        </View>
      ) : null}
    </>
  );
  return (
    <Rail
      node={restricted
        ? <View style={styles.locked}><Lock size={18} strokeWidth={2} color={color.muted} /></View>
        : <Avatar name={patient.name} size={40} photoUri={patient.photoUri} />}
      last={last} waiting={handoverOpen || (!restricted && note.proposals.some(needsConfirmation))}>
      {restricted ? (
        <View style={styles.gap}>
          <View accessible accessibilityLabel={copy.log.restrictedLabel(maskedName(patient), author, time)} style={styles.gap}>{body}</View>
          <AskHandover patient={patient} quiet />
        </View>
      ) : <Press onPress={onPress} style={styles.gap}>{body}</Press>}
    </Rail>
  );
}

const styles = StyleSheet.create({
  locked: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: color.wash, alignItems: 'center', justifyContent: 'center' },
  gap: { gap: space.xs },
  top: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: space.sm },
  shrink: { flexShrink: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs },
});
