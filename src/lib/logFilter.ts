import type { AuditEntry, Handover, Note, Nurse, Patient } from '@/data/types';
import { holderOf, isOpen } from './handover';

export type LogFilter = 'all' | 'notes' | 'activity' | 'mine' | 'review' | 'unsynced';

type Base = { id: string; at: number; patient: Patient; author: string; mine: boolean };
export type NoteItem = Base & { kind: 'note'; note: Note; holder: string; handoverOpen: boolean };
// One thing a person did. `count` is above 1 when they decided several flags of one note in one go.
export type ActivityItem = Base & { kind: 'activity'; entry: AuditEntry; count: number };
export type LogItem = NoteItem | ActivityItem;

const TOGETHER = 60_000;

// Writing a note is already the note itself, and syncing happens on its own.
const worthShowing = (e: AuditEntry) => !(e.entity === 'note' && (e.action === 'create' || e.action === 'sync'));

const joins = (a: AuditEntry, b: AuditEntry) =>
  a.entity === 'proposal' && b.entity === 'proposal' && (a.action === 'confirm' || a.action === 'reject')
  && a.action === b.action && a.actorId === b.actorId && a.patientId === b.patientId && Math.abs(a.timestamp - b.timestamp) < TOGETHER;

// Every note and everything done about it, for everyone in the home, newest first.
export function buildLog(
  data: { notes: Note[]; patients: Patient[]; nurses: Nurse[]; handovers: Handover[]; audit: AuditEntry[]; assignedIds: string[] },
  filter: LogFilter,
  query: string,
): LogItem[] {
  const q = query.trim().toLowerCase();
  const base = (id: string, at: number, patientId: string, authorId: string): Base | null => {
    const patient = data.patients.find((p) => p.id === patientId);
    if (!patient) return null;
    const author = data.nurses.find((n) => n.id === authorId)?.name ?? '';
    return { id, at, patient, author, mine: data.assignedIds.includes(patientId) };
  };

  const activity: ActivityItem[] = [];
  for (const entry of data.audit) {
    if (!worthShowing(entry)) continue;
    const last = activity[activity.length - 1];
    if (last && joins(last.entry, entry)) {
      last.count += 1;
      continue;
    }
    const shared = base(entry.id, entry.timestamp, entry.patientId, entry.actorId);
    if (shared) activity.push({ ...shared, kind: 'activity', entry, count: 1 });
  }

  const notes = data.notes.flatMap((note): NoteItem[] => {
    const shared = base(note.id, note.timestamp, note.patientId, note.authorId);
    if (!shared) return [];
    return [{
      ...shared, kind: 'note', note,
      holder: holderOf(data.nurses, note.patientId)?.name ?? '',
      handoverOpen: data.handovers.some((h) => h.patientId === note.patientId && isOpen(h)),
    }];
  });

  // Activity is stored oldest first. Reversed and put first, it stays above the note it is about when the times match.
  return [...activity.reverse(), ...notes].sort((a, b) => b.at - a.at).filter((item) => {
    if (filter === 'notes' && item.kind !== 'note') return false;
    if (filter === 'activity' && item.kind !== 'activity') return false;
    if (filter === 'mine' && !item.mine) return false;
    if (filter === 'review' && !(item.kind === 'note' && item.handoverOpen)) return false;
    if (filter === 'unsynced' && !(item.kind === 'note' && item.note.syncStatus === 'local')) return false;
    if (!q) return true;
    const fields = [item.patient.name, item.patient.room ?? '', item.author];
    if (item.kind === 'note') fields.push(item.holder, item.note.originalText);
    return fields.some((f) => f.toLowerCase().includes(q));
  });
}
