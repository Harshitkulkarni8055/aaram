import { describe, expect, it } from 'vitest';
import { partOfDay } from './day';

describe('partOfDay', () => {
  it.each([
    [0, 'evening'], [5, 'evening'], [6, 'morning'], [11, 'morning'],
    [12, 'afternoon'], [17, 'afternoon'], [18, 'evening'], [23, 'evening'],
  ])('%i:00 is %s', (hour, part) => expect(partOfDay(hour)).toBe(part));
});
