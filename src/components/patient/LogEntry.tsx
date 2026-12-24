import { Lock, TriangleAlert } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { AppText, Card, cardStyle, LanguageTag, NoteText, Press, SyncPill } from '@/components/ui';
import { copy, languageName } from '@/constants/copy';
import { mustShowInFull } from '@/lib/facts';
import { bedLabel, firstName, formatStamp } from '@/lib/format';
import type { LogItem } from '@/lib/logFilter';
import { color, space } from '@/theme';

export function LogEntry({ item, onPress }: { item: LogItem; onPress: () => void }) {
  const { note, patient, restricted, handoverOpen } = item;
  const author = firstName(item.author);
  const time = formatStamp(note.timestamp);
  const body = (
    <>
      <View style={styles.top}>
        <AppText variant="bodyStrong" style={styles.shrink}>
          {restricted ? patient.bedId : `${patient.bedId} · ${patient.name}`}
        </AppText>
        <AppText variant="caption" tone="muted">{time}</AppText>
      </View>
      {restricted ? (
        <View style={styles.line}>
          <Lock size={24} strokeWidth={2} color={color.muted} />
          <AppText tone="muted" style={styles.shrink}>{copy.restricted}</AppText>
        </View>
      ) : (
        <NoteText quoted text={note.originalText} language={note.language} numberOfLines={mustShowInFull(note) ? undefined : 3} />
      )}
      <View style={styles.meta}>
        <AppText variant="caption" tone="muted">{author} ·</AppText>
        <LanguageTag label={languageName[note.language]} />
        <SyncPill status={note.syncStatus} />
      </View>
      {handoverOpen ? (
        <View style={styles.line}>
          <TriangleAlert size={16} strokeWidth={2} color={color.critical} />
          <AppText variant="caption" tone="critical" style={styles.shrink}>{copy.status.handoverOpen}</AppText>
        </View>
      ) : null}
    </>
  );
  if (restricted) {
    return (
      <Card style={styles.gap}>
        <View accessible accessibilityLabel={copy.log.restrictedLabel(bedLabel(patient.bedId), author, time)} style={styles.gap}>{body}</View>
      </Card>
    );
  }
  return <Press onPress={onPress} style={[cardStyle(), styles.gap]}>{body}</Press>;
}

const styles = StyleSheet.create({
  gap: { gap: space.sm },
  top: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: space.sm },
  shrink: { flexShrink: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs },
});
