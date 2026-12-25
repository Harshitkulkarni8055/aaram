import { Check, CircleCheck, CircleX, Clock, CloudCheck, type LucideIcon, Smartphone, TriangleAlert } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { categoryName, copy } from '@/constants/copy';
import type { Category, Decision } from '@/data/types';
import { haptics } from '@/lib/haptics';
import { color, radius, space, tap, type } from '@/theme';
import { AppText } from './AppText';
import { categories, categoryLook } from './category';
import { Press } from './Press';

type Kind = 'confirmed' | 'pending' | 'rejected' | 'todo' | 'upToDate' | 'local' | 'synced';

const looks: Record<Kind, { icon: LucideIcon; tone: keyof typeof color; bg: string }> = {
  confirmed: { icon: CircleCheck, tone: 'confirmed', bg: color.confirmedBg },
  pending: { icon: Clock, tone: 'pending', bg: color.pendingBg },
  rejected: { icon: CircleX, tone: 'muted', bg: color.wash },
  todo: { icon: TriangleAlert, tone: 'critical', bg: color.criticalBg },
  upToDate: { icon: CircleCheck, tone: 'confirmed', bg: color.confirmedBg },
  local: { icon: Smartphone, tone: 'pending', bg: color.pendingBg },
  synced: { icon: CloudCheck, tone: 'info', bg: color.infoBg },
};

export const kindOf = (d: Decision): 'confirmed' | 'pending' | 'rejected' =>
  d === 'accepted' ? 'confirmed' : d;

export function StatusPill({ kind, label }: { kind: Kind; label: string }) {
  const { icon: Icon, tone, bg } = looks[kind];
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Icon size={16} strokeWidth={2} color={color[tone]} />
      <AppText variant="caption" tone={tone} style={styles.shrink}>{label}</AppText>
    </View>
  );
}

export const TodoPill = ({ count }: { count: number }) =>
  count > 0
    ? <StatusPill kind="todo" label={copy.status.todo(count)} />
    : <StatusPill kind="upToDate" label={copy.status.upToDate} />;

export const SyncPill = ({ status }: { status: 'local' | 'synced' }) =>
  <StatusPill kind={status} label={copy.status[status]} />;

export function CategoryChip({ category, needsCategory }: { category: Category; needsCategory?: boolean }) {
  const { icon: Icon, mark, fg, bg } = categoryLook[category];
  return (
    <View style={[styles.pill, { backgroundColor: bg }, category === 'other' && styles.outlined]}>
      <Icon size={16} strokeWidth={2} color={mark} />
      <AppText variant="caption" style={[styles.shrink, { color: fg }]}>
        {needsCategory ? copy.common.categoryNeeded : categoryName[category]}
      </AppText>
    </View>
  );
}

type ChoiceProps<T extends string> = {
  options: { value: T; label: string }[]; value: T | null; onChange: (v: T) => void;
  disabled?: boolean; role?: 'button' | 'radio';
};

// Single choice chips. The chosen one has a tick, not only a colour.
export function ChoiceChips<T extends string>({ options, value, onChange, disabled = false, role = 'radio' }: ChoiceProps<T>) {
  return options.map((o) => {
    const on = o.value === value;
    return (
      <Press
        key={o.value}
        disabled={disabled}
        accessibilityRole={role}
        accessibilityLabel={o.label}
        accessibilityState={role === 'radio' ? { checked: on, disabled } : { selected: on, disabled }}
        onPress={() => { haptics.select(); onChange(o.value); }}
        style={[styles.choice, on && styles.choiceOn]}
      >
        {on ? <Check size={16} strokeWidth={2} color={color.onDark} /> : null}
        <AppText variant="bodyStrong" tone={on ? 'onDark' : disabled ? 'muted' : 'ink'} style={/[^\x00-\x7F]/.test(o.label) ? scriptFont(o.label) : null}>
          {o.label}
        </AppText>
      </Press>
    );
  });
}

// Language names in their own script need their own font.
function scriptFont(label: string) {
  if (/[\u0900-\u097F]/.test(label)) return { fontFamily: 'NotoSansDevanagari_600SemiBold', lineHeight: 28 };
  if (/[\u0C00-\u0C7F]/.test(label)) return { fontFamily: 'NotoSansTelugu_600SemiBold', lineHeight: 28 };
  return null;
}

export function LanguageTag({ label }: { label: string }) {
  const font = scriptFont(label);
  return (
    <AppText variant="caption" tone="muted" style={font ? { fontFamily: font.fontFamily, lineHeight: 22 } : type.caption}>
      {label}
    </AppText>
  );
}

export function CategoryPicker({ value, onChange }: { value: Category | null; onChange: (c: Category) => void }) {
  return (
    <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel={copy.common.chooseCategory}>
      <ChoiceChips options={categories.map((c) => ({ value: c, label: categoryName[c] }))} value={value} onChange={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, minHeight: 28, maxWidth: '100%',
    paddingLeft: 8, paddingRight: 10, paddingVertical: space.xs, borderRadius: radius.pill,
  },
  shrink: { flexShrink: 1 },
  outlined: { borderWidth: 1, borderColor: color.border },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  choice: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: tap.min, paddingHorizontal: space.lg,
    borderRadius: radius.pill, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border,
  },
  choiceOn: { backgroundColor: color.solid, borderColor: color.solid },
});
