import { describe, expect, it } from 'vitest';
import { formatDay, formatFull, formatStamp, formatStampInline, formatTime, formatTimer, maskedName, withRoom } from './format';

const at = (y: number, m: number, d: number, h: number, min: number) => new Date(y, m - 1, d, h, min).getTime();
const now = at(2026, 12, 24, 21, 40);

describe('format', () => {
  it.each([
    [now - 30_000, 'Just now'],
    [now - 12 * 60_000, '12 min ago'],
    [at(2026, 12, 24, 0, 5), '12:05 am'],
    [at(2026, 12, 24, 12, 0), '12:00 pm'],
    [at(2026, 12, 23, 21, 40), 'Yesterday, 9:40 pm'],
    [at(2026, 12, 22, 21, 40), '22 Dec, 9:40 pm'],
    [at(2025, 12, 22, 21, 40), '22 Dec 2025, 9:40 pm'],
  ])('stamps %#', (t, expected) => expect(formatStamp(t, now)).toBe(expected));

  it('formats the other cases', () => {
    expect(formatFull(now - 1000, now)).toBe('24 Dec, 9:39 pm');
    expect(formatStampInline(at(2026, 12, 23, 9, 5), now)).toBe('yesterday, 9:05 am');
    expect(formatDay(at(2026, 12, 23, 23, 59), now)).toBe('Yesterday');
    expect(formatTime(at(2026, 12, 24, 13, 7))).toBe('1:07 pm');
    expect(formatTimer(72_000)).toBe('1:12');
  });

  it('shows a room only once a nurse has added it', () => {
    expect(withRoom({ name: 'Venkat Rao', room: null })).toBe('Venkat Rao');
    expect(withRoom({ name: 'Venkat Rao', room: 'Room 12' })).toBe('Venkat Rao, Room 12');
    expect(maskedName({ name: 'Venkat Rao', room: null })).toBe('Patient VR');
    expect(maskedName({ name: 'Venkat Rao', room: 'Room 12' })).toBe('Room 12');
  });
});
