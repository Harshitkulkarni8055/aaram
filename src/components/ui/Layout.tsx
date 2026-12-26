import { StatusBar } from 'expo-status-bar';
import { ChevronLeft, ChevronRight, Info, type LucideIcon, TriangleAlert, X } from '@/components/icons';
import type { ReactNode } from 'react';
import { type ColorValue, KeyboardAvoidingView, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { copy } from '@/constants/copy';
import { color, headerMaxScale, radius, shadow, space, tap } from '@/theme';
import { AppText } from './AppText';
import { SecondaryButton } from './Buttons';
import { HeaderArt } from './HeaderArt';
import { Press } from './Press';

export function SafetyBanner({ onBrand = false }: { onBrand?: boolean }) {
  const tone = onBrand ? 'onBrand' : 'muted';
  return (
    <View style={styles.banner} accessible accessibilityLabel={copy.banner}>
      <TriangleAlert size={16} strokeWidth={2} color={color[tone]} />
      <AppText variant="caption" tone={tone} style={styles.flexText}>{copy.banner}</AppText>
    </View>
  );
}

type ScreenProps = { children: ReactNode; header?: ReactNode; hero?: boolean; form?: boolean };

// Every screen sits below the status bar and keeps the banner in view.
// With a header, the content starts behind its curved edge: give the content a paddingTop of underHeader.
// With `hero`, only the banner is pinned and the content draws its own top.
// `form` keeps the content above the keyboard. It has to be this view: its position is measured from the full screen.
export function Screen({ children, header, hero = false, form = false }: ScreenProps) {
  const insets = useSafeAreaInsets();
  if (hero) {
    return (
      <View style={styles.screen}>
        <StatusBar style="dark" />
        <View style={[styles.heroTop, { paddingTop: insets.top }]}><SafetyBanner onBrand /></View>
        {children}
      </View>
    );
  }
  if (header) {
    return (
      <View style={styles.screen}>
        <StatusBar style="dark" />
        <View style={[styles.brand, { paddingTop: insets.top }]}>
          <HeaderArt />
          <SafetyBanner onBrand />
          {header}
        </View>
        {form
          ? <KeyboardAvoidingView behavior="padding" style={styles.under}>{children}</KeyboardAvoidingView>
          : <View style={styles.under}>{children}</View>}
      </View>
    );
  }
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View style={{ height: insets.top }} />
      <SafetyBanner />
      {children}
    </View>
  );
}

type BrandHeaderProps = {
  title: string; big?: boolean; eyebrow?: string; subtitle?: string; start?: ReactNode; end?: ReactNode; children?: ReactNode;
};

// What goes inside the curved header.
export function BrandHeader({ title, big = false, eyebrow, subtitle, start, end, children }: BrandHeaderProps) {
  return (
    <View style={styles.brandBody}>
      {eyebrow ? (
        <View style={styles.brandRow}>
          <AppText tone="onBrand" maxFontSizeMultiplier={headerMaxScale} style={styles.flexText}>{eyebrow}</AppText>
          {end}
        </View>
      ) : null}
      <View style={styles.brandRow}>
        {start}
        <View style={styles.flexText}>
          <AppText variant={big ? 'display' : 'title'} tone="onBrand" accessibilityRole="header" maxFontSizeMultiplier={headerMaxScale}>{title}</AppText>
          {subtitle ? <AppText tone="onBrand" maxFontSizeMultiplier={headerMaxScale}>{subtitle}</AppText> : null}
        </View>
        {eyebrow ? null : end}
      </View>
      {children}
    </View>
  );
}

// One step on a timeline: a dot or a face, a line down to the next one, and the content. An orange dot is waiting for a nurse.
// Beside a face, the content sits in a white bubble, unless it is `bare`.
type RailProps = { children: ReactNode; node?: ReactNode; waiting?: boolean; last?: boolean; bare?: boolean };

export function Rail({ children, node, waiting = false, last = false, bare = false }: RailProps) {
  return (
    <View style={styles.rail}>
      <View style={[styles.track, !!node && styles.trackWide]}>
        {node ? (
          <View>{node}{waiting ? <View style={styles.mark} /> : null}</View>
        ) : <View style={[styles.dot, waiting && styles.dotWaiting]} />}
        {last ? null : <View style={styles.thread} />}
      </View>
      <View style={[styles.flexText, node ? styles.bubbleStep : last ? null : styles.step]}>
        {node && !bare ? <View style={[styles.card, styles.bubble]}>{children}</View> : children}
      </View>
    </View>
  );
}

type TicketProps = { children: ReactNode; stub: ReactNode; style?: StyleProp<ViewStyle> };

// A handover is a ticket passed from one nurse to the next: the head says what it is, the stub below the tear is the action.
export function Ticket({ children, stub, style }: TicketProps) {
  return (
    // The colour behind hides the hairline that pixel rounding leaves between the two parts.
    <View style={[styles.ticketShadow, style]}>
    <View style={styles.ticket}>
      <View style={styles.ticketHead}>{children}</View>
      <View style={styles.ticketStub}>
        <View style={styles.tear}><View style={styles.tearLine} /></View>
        <View style={[styles.notch, styles.notchLeft]} />
        <View style={[styles.notch, styles.notchRight]} />
        {stub}
      </View>
    </View>
    </View>
  );
}

// A plain rounded block with a tinted head. No tear and no notches, so it does not read as a ticket.
export function HeadedCard({ children, head, tint }: { children: ReactNode; head: ReactNode; tint: ColorValue }) {
  return (
    <View style={styles.headed}>
      <View style={styles.headedClip}>
        <View style={[styles.headedPart, { backgroundColor: tint }]}>{head}</View>
        <View style={styles.headedPart}>{children}</View>
      </View>
    </View>
  );
}

type HeaderProps = { title: string; subtitle?: string; onBack: () => void; icon?: 'back' | 'close' };

export function ScreenHeader({ title, subtitle, onBack, icon = 'back' }: HeaderProps) {
  const Icon = icon === 'back' ? ChevronLeft : X;
  return (
    <BrandHeader
      title={title}
      subtitle={subtitle}
      start={(
        <Press onPress={onBack} accessibilityLabel={icon === 'back' ? copy.common.back : copy.common.close} style={styles.back}>
          <Icon size={28} strokeWidth={2} color={color.onBrand} />
        </Press>
      )}
    />
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}
export const cardStyle = () => styles.card;
export const Divider = () => <View style={styles.divider} />;

export function SectionTitle({ children }: { children: string }) {
  return <AppText variant="section" accessibilityRole="header">{children}</AppText>;
}

export function InfoNote({ text, icon: Icon = Info }: { text: string; icon?: LucideIcon }) {
  return (
    <View style={styles.info}>
      <Icon size={24} strokeWidth={2} color={color.info} />
      <AppText tone="info" style={styles.flexText}>{text}</AppText>
    </View>
  );
}

type EmptyProps = { icon: LucideIcon; title: string; body?: string; action?: { label: string; onPress: () => void } };

export function EmptyState({ icon: Icon, title, body, action }: EmptyProps) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}><Icon size={32} strokeWidth={2} color={color.ink} /></View>
      <AppText variant="heading" style={styles.centred}>{title}</AppText>
      {body ? <AppText tone="muted" style={styles.centred}>{body}</AppText> : null}
      {action ? <SecondaryButton label={action.label} onPress={action.onPress} style={styles.emptyAction} /> : null}
    </View>
  );
}

export const Chevron = () => <ChevronRight size={24} strokeWidth={2} color={color.muted} />;

export const underHeader = radius.curve + space.xl;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  banner: {
    minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: space.sm,
    paddingHorizontal: space.lg, paddingVertical: space.xs,
  },
  // Drawn above the content that follows it, which slides under the rounded edge.
  brand: {
    zIndex: 1, backgroundColor: color.brand, boxShadow: shadow.header,
    borderBottomLeftRadius: radius.curve, borderBottomRightRadius: radius.curve,
  },
  under: { flex: 1, marginTop: -radius.curve },
  brandBody: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.xl, gap: space.md },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flexText: { flex: 1 },
  heroTop: { backgroundColor: color.brand },
  ticketShadow: { borderRadius: radius.lg, boxShadow: shadow.ticket },
  ticket: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: color.surface },
  ticketHead: { gap: space.lg, padding: space.xl, paddingBottom: space.xxl },
  ticketStub: { gap: space.lg, padding: space.xl, paddingTop: space.xxl },
  headed: { borderRadius: radius.lg, boxShadow: shadow.card },
  headedClip: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: color.surface },
  headedPart: { gap: space.lg, padding: space.xl },
  tear: { position: 'absolute', top: -1, left: space.xxl, right: space.xxl, height: 2, overflow: 'hidden' },
  tearLine: { height: 4, borderWidth: 2, borderStyle: 'dashed', borderColor: color.primary, opacity: 0.35 },
  notch: { position: 'absolute', top: -12, width: 24, height: 24, borderRadius: radius.pill, backgroundColor: color.bg },
  notchLeft: { left: -12 },
  notchRight: { right: -12 },
  rail: { flexDirection: 'row', gap: space.md },
  track: { width: 12, alignItems: 'center' },
  trackWide: { width: 40 },
  mark: { position: 'absolute', right: -2, bottom: -2, width: 14, height: 14, borderRadius: radius.pill, borderWidth: 2, borderColor: color.surface, backgroundColor: color.accent },
  dot: { width: 12, height: 12, marginTop: 6, borderRadius: radius.pill, backgroundColor: color.primary },
  dotWaiting: { backgroundColor: color.accent },
  thread: { flex: 1, width: 2, marginTop: 6, marginBottom: -2, borderRadius: radius.pill, backgroundColor: color.border },
  bubbleStep: { paddingBottom: space.md },
  bubble: { borderRadius: radius.md },
  step: { paddingBottom: space.xxl },
  back: { width: tap.min, height: tap.min, marginLeft: -space.md, marginRight: -space.sm, alignItems: 'center', justifyContent: 'center' },
  centred: { textAlign: 'center' },
  card: {
    backgroundColor: color.surface, borderRadius: radius.lg, padding: space.lg, borderWidth: 1,
    borderColor: color.surface, boxShadow: shadow.card,
  },
  divider: { height: 1, backgroundColor: color.border, marginVertical: space.md },
  info: { flexDirection: 'row', gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: color.infoBg },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xxl, paddingHorizontal: space.lg },
  emptyIcon: {
    width: 72, height: 72, marginBottom: space.xs, borderRadius: radius.pill, backgroundColor: color.soft,
    alignItems: 'center', justifyContent: 'center',
  },
  emptyAction: { marginTop: space.sm, alignSelf: 'stretch' },
});
