import { ChevronLeft, ChevronRight, Info, type LucideIcon, TriangleAlert, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { copy } from '@/constants/copy';
import { color, radius, shadow, space, tap } from '@/theme';
import { AppText } from './AppText';
import { SecondaryButton } from './Buttons';
import { Press } from './Press';

// onBrand sits on the Home gradient, where yellow would fight the orange.
export function SafetyBanner({ onBrand = false }: { onBrand?: boolean }) {
  const tone = onBrand ? 'ink' : 'pending';
  return (
    <View style={[styles.banner, onBrand && styles.onBrand]} accessible accessibilityLabel={copy.banner}>
      <TriangleAlert size={16} strokeWidth={2} color={color[tone]} />
      <AppText variant="caption" tone={tone} style={styles.flexText}>{copy.banner}</AppText>
    </View>
  );
}

// Every screen sits below the status bar. Home passes fixedBanner={false} and scrolls its own.
export function Screen({ children, fixedBanner = true }: { children: ReactNode; fixedBanner?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      <View style={{ height: insets.top, backgroundColor: fixedBanner ? color.pendingBg : color.brand500 }} />
      {fixedBanner ? <SafetyBanner /> : null}
      {children}
    </View>
  );
}

// The title row of every page. TabHeader and ScreenHeader share it, so titles sit at the same height everywhere.
const titleRow = { minHeight: tap.min, flexDirection: 'row', alignItems: 'center' } as const;

// Header of the four tab pages. It stays above the scrolling content.
export function TabHeader({ title, end }: { title: string; end?: ReactNode }) {
  return (
    <View style={styles.tabHeader}>
      <AppText variant="title" accessibilityRole="header" style={styles.flexText}>{title}</AppText>
      {end}
    </View>
  );
}

type HeaderProps = { title: string; subtitle?: string; onBack: () => void; icon?: 'back' | 'close' };

export function ScreenHeader({ title, subtitle, onBack, icon = 'back' }: HeaderProps) {
  const Icon = icon === 'back' ? ChevronLeft : X;
  return (
    <View style={styles.header}>
      <View style={titleRow}>
        <Press onPress={onBack} accessibilityLabel={icon === 'back' ? copy.common.back : copy.common.close} style={styles.iconButton}>
          <Icon size={24} strokeWidth={2} color={color.ink} />
        </Press>
        <AppText variant="heading" accessibilityRole="header" style={[styles.flexText, styles.centred]}>{title}</AppText>
        <View style={styles.iconButton} />
      </View>
      {subtitle ? <AppText variant="bodyStrong" tone="muted" style={[styles.centred, styles.subtitle]}>{subtitle}</AppText> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}
export const cardStyle = () => styles.card;
export const Divider = () => <View style={styles.divider} />;

export function SectionTitle({ children }: { children: string }) {
  return <AppText variant="heading" accessibilityRole="header">{children}</AppText>;
}

export function InfoNote({ text }: { text: string }) {
  return (
    <View style={styles.info}>
      <Info size={24} strokeWidth={2} color={color.info} />
      <AppText tone="info" style={styles.flexText}>{text}</AppText>
    </View>
  );
}

type EmptyProps = { icon: LucideIcon; title: string; body?: string; action?: { label: string; onPress: () => void } };

export function EmptyState({ icon: Icon, title, body, action }: EmptyProps) {
  return (
    <View style={styles.empty}>
      <Icon size={40} strokeWidth={2} color={color.brand500} />
      <AppText variant="heading" style={styles.centred}>{title}</AppText>
      {body ? <AppText tone="muted" style={styles.centred}>{body}</AppText> : null}
      {action ? <SecondaryButton label={action.label} onPress={action.onPress} style={styles.emptyAction} /> : null}
    </View>
  );
}

export const Chevron = () => <ChevronRight size={24} strokeWidth={2} color={color.muted} />;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  banner: {
    minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: space.sm,
    paddingHorizontal: space.lg, paddingVertical: space.xs, backgroundColor: color.pendingBg,
  },
  onBrand: { backgroundColor: 'transparent' },
  flexText: { flex: 1 },
  tabHeader: { ...titleRow, gap: space.md, marginTop: space.sm, paddingHorizontal: space.lg },
  header: { marginTop: space.sm, paddingHorizontal: space.xs },
  subtitle: { marginTop: -space.sm, paddingHorizontal: space.lg },
  centred: { textAlign: 'center' },
  iconButton: { width: tap.min, height: tap.min, alignItems: 'center', justifyContent: 'center' },
  card: {
    backgroundColor: color.surface, borderRadius: radius.lg, padding: space.lg, borderWidth: 1,
    borderColor: color.border, boxShadow: shadow.card,
  },
  divider: { height: 1, backgroundColor: color.border, marginVertical: space.md },
  info: { flexDirection: 'row', gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: color.infoBg },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xxl, paddingHorizontal: space.lg },
  emptyAction: { marginTop: space.sm, alignSelf: 'stretch' },
});
