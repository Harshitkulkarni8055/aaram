import { useRouter } from 'expo-router';
import { ClipboardList, Lock, Search, X } from '@/components/icons';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, SectionList, StyleSheet, TextInput, View } from 'react-native';
import { useNavInset } from '@/components/nav/useNavInset';
import { LogEntry } from '@/components/patient/LogEntry';
import { AppText, BrandHeader, ChoiceChips, EmptyState, InfoNote, Press, Screen, TextButton } from '@/components/ui';
import { copy } from '@/constants/copy';
import { announce } from '@/lib/a11y';
import { groupByDay } from '@/lib/format';
import { SERVER } from '@/api/client';
import { buildLog, type LogFilter } from '@/lib/logFilter';
import { useCurrentNurse } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { useOrganization } from '@/store/useSession';
import { useOnTabReselect } from '@/store/useTabReselect';
import { color, radius, space, tap, type } from '@/theme';

// The server sends only notes, about this nurse's own patients, so the other filters would change nothing.
const offered: LogFilter[] = SERVER ? ['all', 'review'] : ['all', 'notes', 'activity', 'mine', 'review', 'unsynced'];
const filters = offered.map((value) => ({ value, label: copy.log.filters[value] }));

export default function CentralLog() {
  const router = useRouter();
  const nurse = useCurrentNurse();
  const notes = useAppStore((s) => s.notes);
  const patients = useAppStore((s) => s.patients);
  const nurses = useAppStore((s) => s.nurses);
  const handovers = useAppStore((s) => s.handovers);
  const audit = useAppStore((s) => s.audit);
  const home = useOrganization();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<LogFilter>('all');
  const inset = useNavInset();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  useOnTabReselect('/log', () => list.current?.scrollTo({ y: 0 }));

  const items = useMemo(
    () => buildLog({ notes, patients, nurses, handovers, audit, assignedIds: nurse.assignedPatientIds }, filter, query),
    [notes, patients, nurses, handovers, audit, nurse, filter, query],
  );
  const sections = useMemo(() => groupByDay(items, (i) => i.at), [items]);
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
    <Screen
      header={(
        <BrandHeader big
          title={copy.log.title}
          end={<TextButton label={copy.handover.title} tone="onBrand" onPress={() => router.push('/handover')} />}
        >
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
        </BrandHeader>
      )}
    >
      <SectionList
        sections={sections}
        keyExtractor={(i) => i.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        stickySectionHeadersEnabled={false}
        renderScrollComponent={(props) => <ScrollView {...props} ref={list} />}
        renderSectionHeader={({ section }) => (
          <AppText variant="section" accessibilityRole="header" style={styles.day}>{section.title}</AppText>
        )}
        renderItem={({ item, index, section }) => <LogEntry item={item} last={index === section.data.length - 1} onPress={() => router.push(`/patient/${item.patient.id}?tab=timeline`)} />}
        ListEmptyComponent={empty}
        ListHeaderComponent={(
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={styles.filters}
              contentContainerStyle={styles.chips}
            >
              <ChoiceChips role="button" options={filters} value={filter} onChange={setFilter} />
            </ScrollView>
            <InfoNote icon={Lock} text={copy.confidential.log(home.name)} />
            {narrowed ? <AppText variant="caption" tone="muted" style={styles.count}>{copy.log.count(items.length)}</AppText> : null}
          </>
        )}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingTop: radius.curve, paddingBottom: inset }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingLeft: space.md, gap: space.sm,
    borderRadius: radius.sm, backgroundColor: color.surface,
  },
  input: { ...type.body, lineHeight: undefined, flex: 1, minHeight: 52, color: color.ink },
  clear: { width: tap.min, height: tap.min, alignItems: 'center', justifyContent: 'center' },
  filters: { flexGrow: 0, flexShrink: 0, marginHorizontal: -space.lg },
  chips: { paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.sm },
  count: { paddingTop: space.md },
  day: { paddingTop: space.xl, paddingBottom: space.lg },
});
