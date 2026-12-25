import { useRouter } from 'expo-router';
import { Cloud, NotebookPen } from '@/components/icons';
import { type ComponentRef, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useNavInset } from '@/components/nav/useNavInset';
import { NoteRow, proposalLabel } from '@/components/patient/NoteCard';
import { ConfirmSheet, type ProposalRef } from '@/components/patient/NoteSheets';
import { Passed } from '@/components/patient/Passed';
import { CompactPatientCard } from '@/components/patient/PatientCard';
import {
  AppText, Avatar, cardStyle, Chevron, EmptyState, HeaderArt, NoteText, Press, PrimaryButton, Screen, SectionTitle, TextButton, Ticket,
} from '@/components/ui';
import { copy } from '@/constants/copy';
import { type AttentionItem, doneCount, todoCount } from '@/lib/facts';
import { firstName, formatStampInline, withRoom } from '@/lib/format';
import { useAssignedPatients, useAttention, useCurrentNurse, useNurseName } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { useOnTabReselect } from '@/store/useTabReselect';
import { color, headerMaxScale, radius, space } from '@/theme';

const ROWS = 3;
const OVERLAP = 96; // how far the ticket sits on the green; always less than its head, so the tear is on cream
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
  const hour = new Date().getHours();
  const stack = fontScale >= 1.4 || width < 330;
  // Part of the next card always shows, so the row reads as scrollable.
  const peek = Math.min(220, (width - space.lg) / 2.3);
  const local = notes.filter((n) => n.syncStatus === 'local').length;
  const needing = new Set(attention.map((a) => a.patient.id)).size;
  const [first, ...others] = attention;
  const rest = showAll ? others : others.slice(0, ROWS);
  const waiting = first?.kind === 'handover' ? handovers.find((h) => h.id === first.id) : undefined;
  const fromFirst = first?.kind === 'request' ? nameOf(first.byId) : waiting?.fromId ? nameOf(waiting.fromId) : '';

  const open = (item: AttentionItem) => {
    if (item.kind === 'handover') router.push(`/patient/${item.patient.id}?tab=timeline`);
    else if (item.kind === 'request') router.push(`/handover?patientId=${item.patient.id}&to=${item.byId}`);
    else setConfirming({ noteId: item.fact.note.id, proposalId: item.fact.proposal.id });
  };

  return (
    <Screen hero>
      <ScrollView ref={scroll} contentContainerStyle={{ paddingBottom: inset }}>
        <View style={[styles.hero, first && styles.heroWithTicket]}>
          <View style={styles.pull} />
          <HeaderArt sky={hour >= 6 && hour < 18 ? 'sun' : 'moon'} />
          <Press onPress={() => router.push('/profile')} accessibilityLabel={copy.home.openProfile} style={styles.me}>
            <Avatar name={nurse.name} size={48} />
            <AppText tone="navText" maxFontSizeMultiplier={headerMaxScale}>{copy.home.greeting(hour, firstName(nurse.name))}</AppText>
          </Press>
          {first ? (
            <View accessible accessibilityRole="header" accessibilityLabel={`${needing} ${copy.home.needYou(needing)}`}>
              <AppText variant="hero" tone="bg" maxFontSizeMultiplier={1}>{needing}</AppText>
              <AppText variant="lead" tone="bg" maxFontSizeMultiplier={headerMaxScale}>{copy.home.needYou(needing)}</AppText>
            </View>
          ) : (
            <View style={styles.caughtUp}>
              <AppText variant="display" tone="bg" accessibilityRole="header" maxFontSizeMultiplier={headerMaxScale}>{copy.home.caughtUp}</AppText>
              <AppText tone="navText">{copy.home.caughtUpBody}</AppText>
            </View>
          )}
        </View>
        <View style={styles.body}>
          {first ? (
            <View style={styles.gap}>
              <Animated.View key={first.id} entering={FadeInDown.springify().damping(18)} style={styles.first}>
                <FirstTicket item={first} from={fromFirst} to={nurse.name} onPress={() => open(first)} />
              </Animated.View>
              {rest.map((item) => (
                <AttentionRow key={item.id} item={item} asker={item.kind === 'request' ? firstName(nameOf(item.byId)) : ''} onPress={() => open(item)} />
              ))}
              {attention.length - 1 > rest.length ? (
                <TextButton label={copy.home.showAll(attention.length)} onPress={() => setShowAll(true)} />
              ) : null}
            </View>
          ) : null}

          <Animated.View entering={FadeInDown.delay(80).springify().damping(18)}>
            <View style={styles.titleRow}>
              <SectionTitle>{copy.home.myPatients}</SectionTitle>
              <TextButton label={copy.home.seeAll} onPress={() => router.navigate('/patients')} />
            </View>
            {patients.length === 0 ? <AppText tone="muted">{copy.patients.empty}</AppText> : patients.length <= FIT ? (
              <View style={[styles.pair, stack && styles.stack]}>
                {patients.map((p) => (
                  <CompactPatientCard key={p.id} patient={p} done={doneCount(notes, p.id)} todo={todoCount(notes, handovers, p.id)} onPress={() => router.push(`/patient/${p.id}`)} style={stack ? null : styles.flex} />
                ))}
              </View>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.patients}>
                {patients.map((p) => (
                  <CompactPatientCard key={p.id} patient={p} done={doneCount(notes, p.id)} todo={todoCount(notes, handovers, p.id)} onPress={() => router.push(`/patient/${p.id}`)} style={{ width: peek }} />
                ))}
              </ScrollView>
            )}
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(160).springify().damping(18)} style={styles.recent}>
            <SectionTitle>{copy.home.recent}</SectionTitle>
            {recent.length === 0 ? <EmptyState icon={NotebookPen} title={copy.home.noNotes} /> : recent.map((n, i) => {
              const patient = patients.find((p) => p.id === n.patientId);
              return patient ? (
                <NoteRow key={n.id} last={i === recent.length - 1} note={n} patient={patient} author={firstName(nameOf(n.authorId))} onPress={() => router.push(`/patient/${patient.id}?tab=timeline`)} />
              ) : null;
            })}
          </Animated.View>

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

type ItemProps = { item: AttentionItem; onPress: () => void };

function describe(item: AttentionItem, asker: string) {
  const category = item.kind === 'flag' ? proposalLabel(item.fact.proposal) : '';
  const title = item.kind === 'handover' ? copy.home.handover : item.kind === 'request' ? copy.home.request(asker) : copy.status.pending;
  const label = item.kind === 'handover'
    ? copy.home.handoverLabel(withRoom(item.patient))
    : category ? copy.home.flagLabel(item.patient.name, category) : `${title}, ${item.patient.name}`;
  return { title: category ? `${title} · ${category}` : title, label };
}

// The one thing to do next. The only large amber area in the app.
function FirstTicket({ item, from, to, onPress }: ItemProps & { from: string; to: string }) {
  const { title, label } = describe(item, firstName(from));
  const action = item.kind === 'handover' ? copy.home.reviewHandover : item.kind === 'request' ? copy.handover.title : copy.patient.review;
  return (
    <Ticket stub={<PrimaryButton arrow label={action} a11yLabel={label} onPress={onPress} />}>
      <View>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="display">{item.patient.name}</AppText>
      </View>
      {item.kind === 'flag' ? <NoteText quoted text={item.fact.proposal.text} language={item.fact.note.language} /> : null}
      {item.kind === 'handover' && from ? <Passed from={from} to={to} time={formatStampInline(item.at)} /> : null}
    </Ticket>
  );
}

function AttentionRow({ item, asker, onPress }: ItemProps & { asker: string }) {
  const { title, label } = describe(item, asker);
  return (
    <Press onPress={onPress} accessibilityLabel={label} style={[cardStyle(), styles.row]}>
      <Avatar name={item.patient.name} size={48} photoUri={item.patient.photoUri} />
      <View style={styles.flex}>
        <AppText variant="heading">{item.patient.name}</AppText>
        <AppText variant="caption" tone="pending">{title}</AppText>
      </View>
      <Chevron />
    </Press>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: {
    paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.xxl, gap: space.sm, backgroundColor: color.primary,
    borderBottomLeftRadius: radius.curve, borderBottomRightRadius: radius.curve,
  },
  heroWithTicket: { paddingBottom: OVERLAP + space.xl },
  pull: { position: 'absolute', top: -600, left: 0, right: 0, height: 600, backgroundColor: color.primary }, // stays green when pulled down
  me: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: space.md },
  caughtUp: { gap: space.xs, paddingTop: space.xxl },
  first: { marginTop: -OVERLAP - space.xxxl },
  pair: { flexDirection: 'row', gap: space.md },
  stack: { flexDirection: 'column' },
  body: { paddingHorizontal: space.lg, paddingTop: space.xxxl, gap: space.xxxl },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  bleed: { marginHorizontal: -space.lg },
  patients: { paddingHorizontal: space.lg, paddingBottom: space.sm, gap: space.md },
  gap: { gap: space.md },
  recent: { gap: space.lg },
  sync: { flexDirection: 'row', gap: space.sm },
});
