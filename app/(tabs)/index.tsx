import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { CircleCheck, Clock, Cloud, type LucideIcon, NotebookPen, TriangleAlert } from 'lucide-react-native';
import { type ComponentRef, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useNavInset } from '@/components/nav/useNavInset';
import { CompactNoteCard, proposalLabel } from '@/components/patient/NoteCard';
import { ConfirmSheet, type ProposalRef } from '@/components/patient/NoteSheets';
import { CompactPatientCard } from '@/components/patient/PatientCard';
import {
  AppText, Avatar, Card, Chevron, EmptyState, Press, SafetyBanner, Screen, SectionTitle, TextButton,
} from '@/components/ui';
import { copy } from '@/constants/copy';
import { type AttentionItem, todoCount } from '@/lib/facts';
import { bedLabel, firstName } from '@/lib/format';
import { useAssignedPatients, useAttention, useCurrentNurse, useNurseName } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { useOnTabReselect } from '@/store/useTabReselect';
import { color, heroGradient, radius, space, tap } from '@/theme';

const ROWS = 4;
const OVERLAP = 32;

export default function Home() {
  const router = useRouter();
  const nurse = useCurrentNurse();
  const patients = useAssignedPatients();
  const attention = useAttention();
  const notes = useAppStore((s) => s.notes);
  const handovers = useAppStore((s) => s.handovers);
  const offline = useAppStore((s) => s.offline);
  const nameOf = useNurseName();
  const inset = useNavInset();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [textBottom, setTextBottom] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [confirming, setConfirming] = useState<ProposalRef | null>(null);
  useOnTabReselect('/', () => scroll.current?.scrollTo({ y: 0 }));

  const recent = useMemo(
    () => notes
      .filter((n) => nurse.assignedPatientIds.includes(n.patientId))
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 5),
    [notes, nurse],
  );
  const local = notes.filter((n) => n.syncStatus === 'local').length;
  const needing = new Set(attention.map((a) => a.patient.id)).size;
  const rows = showAll ? attention : attention.slice(0, ROWS);

  return (
    <Screen fixedBanner={false}>
      <ScrollView ref={scroll} contentContainerStyle={{ paddingBottom: inset }}>
        <SafetyBanner />
        {/* White text stays in the top 55 per cent, where the orange is dark enough. */}
        <LinearGradient {...heroGradient} style={{ height: Math.max(220, (textBottom + 16) / 0.55) }}>
          <View
            style={styles.hero}
            onLayout={(e) => setTextBottom(e.nativeEvent.layout.y + e.nativeEvent.layout.height)}
          >
            <View style={styles.flex}>
              <AppText variant="title" tone="onDark" accessibilityRole="header">
                {copy.home.greeting(new Date().getHours(), firstName(nurse.name))}
              </AppText>
              <AppText tone="onDark">{copy.home.summary(patients.length, needing)}</AppText>
            </View>
            <Press onPress={() => router.push('/profile')} accessibilityLabel={copy.home.openProfile}>
              <Avatar name={nurse.name} size={48} />
            </Press>
          </View>
        </LinearGradient>

        <View style={styles.body}>
          <Card style={styles.attention}>
            <View style={styles.titleRow}>
              <SectionTitle>{copy.home.attention}</SectionTitle>
              {attention.length > 0 ? <AppText variant="heading">{attention.length}</AppText> : null}
            </View>
            {attention.length === 0 ? (
              <View style={styles.row}>
                <IconTile icon={CircleCheck} fg={color.confirmed} bg={color.confirmedBg} />
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{copy.home.caughtUp}</AppText>
                  <AppText tone="muted">{copy.home.caughtUpBody}</AppText>
                </View>
              </View>
            ) : rows.map((item, i) => (
              <View key={item.id}>
                {i > 0 ? <View style={styles.line} /> : null}
                <AttentionRow
                  item={item}
                  onPress={() => (item.kind === 'handover'
                    ? router.push(`/patient/${item.patient.id}?tab=timeline`)
                    : setConfirming({ noteId: item.fact.note.id, proposalId: item.fact.proposal.id }))}
                />
              </View>
            ))}
            {attention.length > rows.length ? (
              <TextButton label={copy.home.showAll(attention.length)} onPress={() => setShowAll(true)} />
            ) : null}
          </Card>

          <View>
            <View style={styles.titleRow}>
              <SectionTitle>{copy.home.myPatients}</SectionTitle>
              <TextButton label={copy.home.seeAll} onPress={() => router.navigate('/patients')} />
            </View>
            {patients.length === 0 ? <AppText tone="muted">{copy.patients.empty}</AppText> : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.patients}>
                {patients.map((p) => (
                  <CompactPatientCard key={p.id} patient={p} todo={todoCount(notes, handovers, p.id)} onPress={() => router.push(`/patient/${p.id}`)} />
                ))}
              </ScrollView>
            )}
          </View>

          <View style={styles.gap}>
            <SectionTitle>{copy.home.recent}</SectionTitle>
            {recent.length === 0 ? <EmptyState icon={NotebookPen} title={copy.home.noNotes} /> : recent.map((n) => {
              const patient = patients.find((p) => p.id === n.patientId);
              return patient ? (
                <CompactNoteCard key={n.id} note={n} patient={patient} author={firstName(nameOf(n.authorId))} onPress={() => router.push(`/patient/${patient.id}?tab=timeline`)} />
              ) : null;
            })}
          </View>

          <View style={styles.sync}>
            <Cloud size={24} strokeWidth={2} color={color.muted} />
            <AppText tone="muted" style={styles.flex}>
              {offline ? `${copy.home.offline} ` : ''}{copy.home.sync(local, notes.length - local)}
            </AppText>
          </View>
        </View>
      </ScrollView>
      <ConfirmSheet target={confirming} onClose={() => setConfirming(null)} />
    </Screen>
  );
}

function IconTile({ icon: Icon, fg, bg }: { icon: LucideIcon; fg: string; bg: string }) {
  return <View style={[styles.tile, { backgroundColor: bg }]}><Icon size={24} strokeWidth={2} color={fg} /></View>;
}

function AttentionRow({ item, onPress }: { item: AttentionItem; onPress: () => void }) {
  const { patient } = item;
  const handover = item.kind === 'handover';
  const category = handover ? '' : proposalLabel(item.fact.proposal);
  return (
    <Press
      onPress={onPress}
      accessibilityLabel={handover
        ? copy.home.handoverLabel(patient.name, bedLabel(patient.bedId).toLowerCase())
        : copy.home.flagLabel(patient.name, category)}
      style={styles.row}
    >
      {handover
        ? <IconTile icon={TriangleAlert} fg={color.critical} bg={color.criticalBg} />
        : <IconTile icon={Clock} fg={color.pending} bg={color.pendingBg} />}
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{handover ? copy.home.handover : copy.status.pending}</AppText>
        <AppText tone="muted">{patient.name} · {handover ? patient.bedId : category}</AppText>
      </View>
      <Chevron />
    </Press>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, marginTop: space.xl },
  body: { paddingHorizontal: space.lg, marginTop: -OVERLAP, gap: space.xxl },
  attention: { gap: space.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: tap.primary, paddingVertical: space.sm },
  line: { height: 1, backgroundColor: color.border },
  tile: { width: 40, height: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  bleed: { marginHorizontal: -space.lg },
  patients: { paddingHorizontal: space.lg, paddingBottom: space.sm, gap: space.md },
  gap: { gap: space.md },
  sync: { flexDirection: 'row', gap: space.sm },
});
