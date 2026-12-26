import { useRouter } from 'expo-router';
import { SERVER } from '@/api/client';
import { Cloud, NotebookPen } from '@/components/icons';
import { type ComponentRef, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useNavInset } from '@/components/nav/useNavInset';
import { NoteRow, proposalLabel } from '@/components/patient/NoteCard';
import { ConfirmSheet, type ProposalRef } from '@/components/patient/NoteSheets';
import { Passed } from '@/components/patient/Passed';
import { CompactPatientCard } from '@/components/patient/PatientCard';
import {
  AppText, Avatar, cardStyle, Chevron, EmptyState, HeaderArt, NoteText, Press, PrimaryButton, Screen, SectionTitle, TextButton, Ticket,
} from '@/components/ui';
import { copy } from '@/constants/copy';
import { partOfDay } from '@/lib/day';
import { type AttentionItem, doneCount, todoCount } from '@/lib/facts';
import { firstName, formatStampInline, withRoom } from '@/lib/format';
import { useHour } from '@/lib/useHour';
import { useAssignedPatients, useAttention, useCurrentNurse, useNurseName } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { useOnTabReselect } from '@/store/useTabReselect';
import { color, headerMaxScale, motion, radius, shadow, space } from '@/theme';

const ROWS = 3;
const OVERLAP = 96; // how far the ticket sits on the header; always less than its head, so the tear is on the page
const FIT = 2; // up to two patients fill the row; more than that scroll

const ease = Easing.out(Easing.cubic);
const arrive = (step: number) => FadeInDown.duration(motion.enter.duration).delay(step * motion.enter.stagger).easing(ease);
const settle = LinearTransition.duration(motion.enter.duration).easing(ease); // the rest slides up when an item is done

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
  const part = partOfDay(useHour());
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
          <HeaderArt sky={part} />
          <View style={styles.greeting}>
            <AppText variant="heading" tone="onBrand" maxFontSizeMultiplier={headerMaxScale}>{copy.home.greeting(part, firstName(nurse.name))}</AppText>
            {first ? (
              <AppText tone="onBrand" maxFontSizeMultiplier={headerMaxScale}>
                {copy.home.startWith[first.kind](firstName(first.patient.name), firstName(fromFirst))}
              </AppText>
            ) : null}
          </View>
          {first ? (
            <View accessible accessibilityRole="header" accessibilityLabel={`${needing} ${copy.home.needYou(needing)}`}>
              <AppText variant="hero" tone="onBrand" maxFontSizeMultiplier={1}>{needing}</AppText>
              <AppText variant="lead" tone="onBrand" maxFontSizeMultiplier={headerMaxScale}>{copy.home.needYou(needing)}</AppText>
            </View>
          ) : (
            <View style={styles.caughtUp}>
              <AppText variant="display" tone="onBrand" accessibilityRole="header" maxFontSizeMultiplier={headerMaxScale}>{copy.home.caughtUp}</AppText>
              <AppText tone="onBrand">{copy.home.caughtUpBody}</AppText>
            </View>
          )}
        </View>
        <View style={styles.body}>
          {first ? (
            <View style={styles.gap}>
              <Animated.View key={first.id} entering={arrive(0)} style={styles.first}>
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

          <Animated.View entering={arrive(1)} layout={settle}>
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

          <Animated.View entering={arrive(2)} layout={settle} style={styles.recent}>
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
              {offline ? `${SERVER ? copy.home.unreachable : copy.home.offline} ` : ''}{copy.home.sync(local, notes.length - local)}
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
  const title = item.kind === 'handover' ? (item.returned ? copy.home.returned : copy.home.handover) : item.kind === 'request' ? copy.home.request(asker) : copy.status.pending;
  const label = item.kind === 'handover'
    ? copy.home.handoverLabel(withRoom(item.patient))
    : category ? copy.home.flagLabel(item.patient.name, category) : `${title}, ${item.patient.name}`;
  return { title: category ? `${title} · ${category}` : title, label };
}

// The one thing to do next. A white ticket over the curve.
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
    paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.xxl, gap: space.sm, backgroundColor: color.brand, boxShadow: shadow.header,
    borderBottomLeftRadius: radius.curve, borderBottomRightRadius: radius.curve,
  },
  heroWithTicket: { paddingBottom: OVERLAP + space.xl },
  pull: { position: 'absolute', top: -600, left: 0, right: 0, height: 600, backgroundColor: color.brand }, // stays orange when pulled down
  greeting: { minHeight: 48, paddingRight: 120 }, // clear of the sun or moon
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
