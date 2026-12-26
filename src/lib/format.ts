const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MINUTE = 60_000;

const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);
export function daysAgo(t: number, now = Date.now()): number {
  return Math.round((startOfDay(now) - startOfDay(t)) / 86_400_000);
}

export function formatTime(t: number): string {
  const d = new Date(t);
  const h = d.getHours();
  return `${h % 12 === 0 ? 12 : h % 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

export function formatDate(t: number, now = Date.now()): string {
  const d = new Date(t);
  const year = d.getFullYear() === new Date(now).getFullYear() ? '' : ` ${d.getFullYear()}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${year}`;
}

// Always the full date and time: confirmations, medication and audit.
export const formatFull = (t: number, now = Date.now()) => `${formatDate(t, now)}, ${formatTime(t)}`;

export function formatStamp(t: number, now = Date.now()): string {
  const age = now - t;
  if (age < MINUTE) return 'Just now';
  if (age < 60 * MINUTE) return `${Math.floor(age / MINUTE)} min ago`;
  const days = daysAgo(t, now);
  if (days <= 0) return formatTime(t);
  if (days === 1) return `Yesterday, ${formatTime(t)}`;
  return formatFull(t, now);
}

// The same stamp in the middle of a sentence.
export const formatStampInline = (t: number, now = Date.now()) =>
  formatStamp(t, now).replace(/^(Just|Yesterday)/, (w) => w.toLowerCase());

export function formatDay(t: number, now = Date.now()): string {
  const days = daysAgo(t, now);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return formatDate(t, now);
}

// Barlow draws the colon this far below the middle of the digits, as a share of the font size.
export const COLON_LIFT = 0.099;

export function formatTimer(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

type Named = { name: string; room: string | null };

// The room appears only after a nurse has added it.
export const withRoom = (p: Named) => (p.room ? `${p.name}, ${p.room}` : p.name);

// For a patient the nurse has no access to: enough to tell two apart, no name.
export const maskedName = (p: Named) => p.room ?? `Patient ${initials(p.name)}`;

export const firstName = (name: string) => name.split(' ')[0];

export const initials = (name: string) =>
  name.split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

export function groupByDay<T>(items: T[], timeOf: (item: T) => number, now = Date.now()): { title: string; data: T[] }[] {
  const groups: { title: string; data: T[] }[] = [];
  for (const item of items) {
    const title = formatDay(timeOf(item), now);
    const last = groups[groups.length - 1];
    if (last?.title === title) last.data.push(item);
    else groups.push({ title, data: [item] });
  }
  return groups;
}
