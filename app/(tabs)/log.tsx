import { useRouter } from 'expo-router';
import { ClipboardList, Search, X } from 'lucide-react-native';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, SectionList, StyleSheet, TextInput, View } from 'react-native';
import { useNavInset } from '@/components/nav/useNavInset';
import { LogEntry } from '@/components/patient/LogEntry';
import { AppText, ChoiceChips, EmptyState, Press, Screen, TextButton } from '@/components/ui';
import { copy } from '@/constants/copy';
import { announce } from '@/lib/a11y';
import { groupByDay } from '@/lib/format';
import { buildLog, type LogFilter } from '@/lib/logFilter';
import { useCurrentNurse } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { useOnTabReselect } from '@/store/useTabReselect';
import { color, radius, space, tap, type } from '@/theme';

const filters = (['all', 'mine', 'review', 'unsynced'] as const).map((value) => ({ value, label: copy.log.filters[value] }));

export default function CentralLog() {
  const router = useRouter();
  const nurse = useCurrentNurse();
  const notes = useAppStore((s) => s.notes);
  const patients = useAppStore((s) => s.patients);
  const nurses = useAppStore((s) => s.nurses);
  const handovers = useAppStore((s) => s.handovers);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<LogFilter>('all');
  const inset = useNavInset();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  useOnTabReselect('/log', () => list.current?.scrollTo({ y: 0 }));

  const items = useMemo(
    () => buildLog({ notes, patients, nurses, handovers, assignedIds: nurse.assignedPatientIds }, filter, query),
    [notes, patients, nurses, handovers, nurse, filter, query],
  );
  const sections = useMemo(() => groupByDay(items, (i) => i.note.timestamp), [items]);
  const q = query.trim();
  const narrowed = q !== '' || filter !== 'all';

  useEffect(() => {
    if (!q) return;
    const timer = setTimeout(() => announce(copy.log.count(items.length)), 600);
    return () => clearTimeout(timer);
  }, [q, items.length]);

  const empty = q
    ? <EmptyState icon={Search} title={copy.log.noMatch(q)} action={{ label: copy.log.clear, onPress: () => setQuery('') }} />
    : filter !== 'all'
      ? <EmptyState icon={ClipboardList} title={copy.log.nothing} action={{ label: copy.log.showAll, onPress: () => setFilter('all') }} />
      : <EmptyState icon={ClipboardList} title={copy.log.empty} />;

  return (
    <Screen>
      <View style={styles.top}>
        <View style={styles.titleRow}>
          <AppText variant="title" accessibilityRole="header" style={styles.title}>{copy.log.title}</AppText>
          <TextButton label={copy.handover.title} onPress={() => router.push('/handover')} />
        </View>
        <View style={styles.search}>
          <Search size={24} strokeWidth={2} color={color.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={copy.log.search}
            placeholderTextColor={color.muted}
            accessibilityLabel={copy.log.search}
            autoCorrect={false}
            returnKeyType="search"
            style={styles.input}
          />
          {query ? (
            <Press onPress={() => setQuery('')} accessibilityLabel={copy.log.clear} style={styles.clear}>
              <X size={24} strokeWidth={2} color={color.ink} />
            </Press>
          ) : null}
        </View>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={styles.filters}
        contentContainerStyle={styles.chips}
      >
        <ChoiceChips role="button" options={filters} value={filter} onChange={setFilter} />
      </ScrollView>
      {narrowed ? <AppText variant="caption" tone="muted" style={styles.count}>{copy.log.count(items.length)}</AppText> : null}
      <SectionList
        sections={sections}
        keyExtractor={(i) => i.note.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        stickySectionHeadersEnabled={false}
        renderScrollComponent={(props) => <ScrollView {...props} ref={list} />}
        renderSectionHeader={({ section }) => (
          <AppText variant="heading" accessibilityRole="header" style={styles.day}>{section.title}</AppText>
        )}
        renderItem={({ item }) => <LogEntry item={item} onPress={() => router.push(`/patient/${item.patient.id}?tab=timeline`)} />}
        ItemSeparatorComponent={Gap}
        ListEmptyComponent={empty}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: inset }}
      />
    </Screen>
  );
}

const Gap = () => <View style={styles.gap} />;

const styles = StyleSheet.create({
  top: { paddingHorizontal: space.lg, paddingTop: space.lg, gap: space.md },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1 },
  search: {
    flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingLeft: space.md, gap: space.sm,
    borderRadius: radius.sm, borderWidth: 1, borderColor: color.border, backgroundColor: color.surface,
  },
  input: { ...type.body, lineHeight: undefined, flex: 1, minHeight: 52, color: color.ink },
  clear: { width: tap.min, height: tap.min, alignItems: 'center', justifyContent: 'center' },
  filters: { flexGrow: 0, flexShrink: 0 },
  chips: { paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.sm },
  count: { paddingHorizontal: space.lg },
  day: { paddingTop: space.md, paddingBottom: space.sm },
  gap: { height: space.md },
});
