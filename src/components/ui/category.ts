import { Ban, Heart, HeartHandshake, type LucideIcon, Pill, StickyNote, TriangleAlert } from 'lucide-react-native';
import type { Category } from '@/data/types';
import { color } from '@/theme';

export const categoryLook: Record<Category, { icon: LucideIcon; fg: string; bg: string }> = {
  preference: { icon: Heart, fg: color.confirmed, bg: color.confirmedBg },
  avoid: { icon: Ban, fg: color.critical, bg: color.criticalBg },
  care_need: { icon: HeartHandshake, fg: color.care, bg: color.careBg },
  medication: { icon: Pill, fg: color.info, bg: color.infoBg },
  allergy: { icon: TriangleAlert, fg: color.critical, bg: color.criticalBg },
  other: { icon: StickyNote, fg: color.muted, bg: color.wash },
};
export const categories: Category[] = ['preference', 'avoid', 'care_need', 'medication', 'allergy', 'other'];
