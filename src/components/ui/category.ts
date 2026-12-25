import { Ban, Heart, HeartHandshake, type LucideIcon, Pill, StickyNote, TriangleAlert } from 'lucide-react-native';
import type { Category } from '@/data/types';
import { color } from '@/theme';

// mark colours the icon, fg the word beside it. Take category icons from here, never by hand.
export const categoryLook: Record<Category, { icon: LucideIcon; mark: string; fg: string; bg: string }> = {
  preference: { icon: Heart, mark: color.like, fg: color.brand700, bg: color.brand50 },
  avoid: { icon: Ban, mark: color.avoid, fg: color.muted, bg: color.wash },
  care_need: { icon: HeartHandshake, mark: color.care, fg: color.care, bg: color.careBg },
  medication: { icon: Pill, mark: color.info, fg: color.info, bg: color.infoBg },
  allergy: { icon: TriangleAlert, mark: color.critical, fg: color.critical, bg: color.criticalBg },
  other: { icon: StickyNote, mark: color.muted, fg: color.muted, bg: color.wash },
};
export const categories: Category[] = ['preference', 'avoid', 'care_need', 'medication', 'allergy', 'other'];
