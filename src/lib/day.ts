export type PartOfDay = 'morning' | 'afternoon' | 'evening';

// Morning until 12, afternoon until 6 pm, then evening through the night until 6 am.
export const partOfDay = (hour: number): PartOfDay =>
  hour >= 6 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'evening';
