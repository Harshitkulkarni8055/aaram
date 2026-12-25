import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { ArrowLeftRight, CircleCheck, Clock, Cloud, type LucideIcon, NotebookPen, TriangleAlert } from 'lucide-react-native';
import { type ComponentRef, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useNavInset } from '@/components/nav/useNavInset';
import { CompactNoteCard, proposalLabel } from '@/components/patient/NoteCard';
import { ConfirmSheet, type ProposalRef } from '@/components/patient/NoteSheets';
import { CompactPatientCard } from '@/components/patient/PatientCard';
import {
  AppText, Avatar, Card, Chevron, EmptyState, Press, SafetyBanner, Screen, SectionTitle, TextButton,
} from '@/components/ui';
import { copy } from '@/constants/copy';
import { type AttentionItem, todoCount } from '@/lib/facts';
import { firstName, withRoom } from '@/lib/format';
import { useAssignedPatients, useAttention, useCurrentNurse, useNurseName } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { useOnTabReselect } from '@/store/useTabReselect';
import { color, heroGradient, radius, space, tap } from '@/theme';

const ROWS = 4;
const FIT = 2; // up to two patients fill the row; more than that scroll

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
  const { width, fontScale } = useWindowDimensions();
  const [cardTop, setCardTop] = useState(140);
  const [cardHeight, setCardHeight] = useState(180);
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
  const stack = fontScale >= 1.4 || width < 330;
  // Part of the next card always shows, so the row reads as scrollable.
  const peek = Math.min(220, (width - space.lg) / 2.3);
  const local = notes.filter((n) => n.syncStatus === 'local').length;
  const needing = new Set(attention.map((a) => a.patient.id)).size;
  const rows = showAll ? attention : attention.slice(0, ROWS);

  return (
    <Screen fixedBanner={false}>
      <ScrollView ref={scroll} contentContainerStyle={{ paddingBottom: inset }}>
        {/* The fade ends halfway down the Needs attention card, whatever its height. */}
        <LinearGradient {...heroGradient} style={[styles.gradient, { height: cardTop + cardHeight / 2 }]} />
        <View style={styles.pull} />
        <SafetyBanner onBrand />
        <View style={styles.hero}>
          <View style={styles.flex}>
            <AppText variant="title" accessibilityRole="header">
              {copy.home.greeting(new Date().getHours(), firstName(nurse.name))}
            </AppText>
            <AppText>{copy.home.summary(patients.length, needing)}</AppText>
          </View>
          <Press onPress={() => router.push('/profile')} accessibilityLabel={copy.home.openProfile}>
            <Avatar name={nurse.name} size={48} />
          </Press>
        </View>

        <View style={styles.body} onLayout={(e) => setCardTop(e.nativeEvent.layout.y)}>
          <View onLayout={(e) => setCardHeight(e.nativeEvent.layout.height)}>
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
                    asker={item.kind === 'request' ? firstName(nameOf(item.byId)) : ''}
                    onPress={() => {
                      if (item.kind === 'handover') router.push(`/patient/${item.patient.id}?tab=timeline`);
                      else if (item.kind === 'request') router.push(`/handover?patientId=${item.patient.id}&to=${item.byId}`);
                      else setConfirming({ noteId: item.fact.note.id, proposalId: item.fact.proposal.id });
                    }}
                  />
                </View>
              ))}
              {attention.length > rows.length ? (
                <TextButton label={copy.home.showAll(attention.length)} onPress={() => setShowAll(true)} />
              ) : null}
            </Card>
          </View>

          <View>
            <View style={styles.titleRow}>
              <SectionTitle>{copy.home.myPatients}</SectionTitle>
              <TextButton label={copy.home.seeAll} onPress={() => router.navigate('/patients')} />
            </View>
            {patients.length === 0 ? <AppText tone="muted">{copy.patients.empty}</AppText> : patients.length <= FIT ? (
              <View style={[styles.pair, stack && styles.stack]}>
                {patients.map((p) => (
                  <CompactPatientCard key={p.id} patient={p} todo={todoCount(notes, handovers, p.id)} onPress={() => router.push(`/patient/${p.id}`)} style={stack ? null : styles.flex} />
                ))}
              </View>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.patients}>
                {patients.map((p) => (
                  <CompactPatientCard key={p.id} patient={p} todo={todoCount(notes, handovers, p.id)} onPress={() => router.push(`/patient/${p.id}`)} style={{ width: peek }} />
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

function AttentionRow({ item, asker, onPress }: { item: AttentionItem; asker: string; onPress: () => void }) {
  const { patient } = item;
  const handover = item.kind === 'handover';
  const category = item.kind === 'flag' ? proposalLabel(item.fact.proposal) : '';
  const title = handover ? copy.home.handover : item.kind === 'request' ? copy.home.request(asker) : copy.status.pending;
  return (
    <Press
      onPress={onPress}
      accessibilityLabel={handover
        ? copy.home.handoverLabel(withRoom(patient))
        : category ? copy.home.flagLabel(patient.name, category) : `${title}, ${patient.name}`}
      style={styles.row}
    >
      {handover
        ? <IconTile icon={TriangleAlert} fg={color.critical} bg={color.criticalBg} />
        : item.kind === 'request' ? <IconTile icon={ArrowLeftRight} fg={color.info} bg={color.infoBg} />
        : <IconTile icon={Clock} fg={color.pending} bg={color.pendingBg} />}
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText tone="muted">{category ? `${patient.name}, ${category.toLowerCase()}` : withRoom(patient)}</AppText>
      </View>
      <Chevron />
    </Press>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.xxxl },
  gradient: { position: 'absolute', top: 0, left: 0, right: 0 },
  // Keeps the space above the page orange when the list is pulled down.
  pull: { position: 'absolute', top: -600, left: 0, right: 0, height: 600, backgroundColor: color.brand500 },
  pair: { flexDirection: 'row', gap: space.md },
  stack: { flexDirection: 'column' },
  body: { paddingHorizontal: space.lg, gap: space.xxl },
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
