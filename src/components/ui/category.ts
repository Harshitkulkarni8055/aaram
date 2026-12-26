import { Ban, Heart, HeartHandshake, type LucideIcon, Pill, StickyNote, TriangleAlert } from '@/components/icons';
import type { Category } from '@/data/types';
import { color } from '@/theme';

// Quiet on purpose. Only avoid (solid black) and allergy (red) stand out. The icon and the word name each one.
const quiet = { mark: color.primary, fg: color.primary, bg: color.soft };

// mark colours the icon, fg the word beside it. Take category icons from here, never by hand.
export const categoryLook: Record<Category, { icon: LucideIcon; mark: string; fg: string; bg: string }> = {
  preference: { icon: Heart, ...quiet, mark: color.like },
  avoid: { icon: Ban, mark: color.avoid, fg: color.onDark, bg: color.primary },
  care_need: { icon: HeartHandshake, ...quiet },
  medication: { icon: Pill, ...quiet },
  allergy: { icon: TriangleAlert, mark: color.critical, fg: color.critical, bg: color.criticalBg },
  other: { icon: StickyNote, mark: color.muted, fg: color.muted, bg: color.wash },
};
export const categories: Category[] = ['preference', 'avoid', 'care_need', 'medication', 'allergy', 'other'];
