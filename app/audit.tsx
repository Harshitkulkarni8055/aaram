import { CircleCheck, CircleX, ClipboardCheck, ClipboardList, CloudCheck, type LucideIcon, Pencil, Plus, Undo2 } from '@/components/icons';
import { useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, EmptyState, Screen, ScreenHeader } from '@/components/ui';
import { auditSentence, copy } from '@/constants/copy';
import type { AuditEntry } from '@/data/types';
import { formatFull, groupByDay, maskedName } from '@/lib/format';
import { useLeave } from '@/lib/useLeave';
import { useCurrentNurse, useNurseName } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { color, radius, space, tap } from '@/theme';

const icons: Record<AuditEntry['action'], LucideIcon> = {
  create: Plus, edit: Pencil, confirm: CircleCheck, reject: CircleX, acknowledge: ClipboardCheck, undo: Undo2, sync: CloudCheck,
};

type Row = { key: string; day: string } | { key: string; entry: AuditEntry };

export default function AuditLog() {
  const leave = useLeave('/more');
  const insets = useSafeAreaInsets();
  const audit = useAppStore((s) => s.audit);
  const nameOf = useNurseName();
  const nurse = useCurrentNurse();
  const patients = useAppStore((s) => s.patients);
  const patientLabel = (id: string) => {
    const p = patients.find((x) => x.id === id);
    if (!p) return '';
    return nurse.assignedPatientIds.includes(id) ? p.name : maskedName(p);
  };
  // Entries are appended in order, so reversing keeps ties from one action in the right order.
  const rows = useMemo(
    () => groupByDay([...audit].reverse(), (e) => e.timestamp).flatMap((g): Row[] => [
      { key: g.title, day: g.title },
      ...g.data.map((entry) => ({ key: entry.id, entry })),
    ]),
    [audit],
  );
  return (
    <Screen header={<ScreenHeader title={copy.audit.title} onBack={leave} />}>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingTop: radius.curve, paddingBottom: insets.bottom + space.xxl }}
        ListEmptyComponent={<EmptyState icon={ClipboardList} title={copy.audit.empty} />}
        renderItem={({ item }) => {
          if ('day' in item) return <AppText variant="section" accessibilityRole="header" style={styles.day}>{item.day}</AppText>;
          const Icon = icons[item.entry.action];
          return (
            <View style={styles.row} accessible>
              <Icon size={24} strokeWidth={2} color={color.muted} />
              <View style={styles.flex}>
                <AppText>{auditSentence(item.entry, nameOf(item.entry.actorId), patientLabel(item.entry.patientId))}</AppText>
                <AppText variant="caption" tone="muted">{formatFull(item.entry.timestamp)}</AppText>
              </View>
            </View>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  day: { paddingTop: space.lg, paddingBottom: space.xs },
  row: { flexDirection: 'row', gap: space.md, minHeight: tap.primary, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: color.border },
  flex: { flex: 1 },
});
