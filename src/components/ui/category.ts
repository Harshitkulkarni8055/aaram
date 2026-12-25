import { Ban, Heart, HeartHandshake, type LucideIcon, Pill, StickyNote, TriangleAlert } from '@/components/icons';
import type { Category } from '@/data/types';
import { color } from '@/theme';

// Quiet on purpose. Only avoid (solid green) and allergy (red) stand out. The icon and the word name each one.
const quiet = { fg: color.primary, bg: color.soft };

export const categoryLook: Record<Category, { icon: LucideIcon; fg: string; bg: string }> = {
  preference: { icon: Heart, ...quiet },
  avoid: { icon: Ban, fg: color.onDark, bg: color.primary },
  care_need: { icon: HeartHandshake, ...quiet },
  medication: { icon: Pill, ...quiet },
  allergy: { icon: TriangleAlert, fg: color.critical, bg: color.criticalBg },
  other: { icon: StickyNote, fg: color.muted, bg: color.wash },
};
export const categories: Category[] = ['preference', 'avoid', 'care_need', 'medication', 'allergy', 'other'];
