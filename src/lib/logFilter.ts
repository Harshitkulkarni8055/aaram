import type { Handover, Note, Nurse, Patient } from '@/data/types';
import { holderOf } from './handover';

export type LogFilter = 'all' | 'mine' | 'review' | 'unsynced';
export type LogItem = {
  note: Note; patient: Patient; author: string; holder: string; restricted: boolean; handoverOpen: boolean;
};

export function buildLog(
  data: { notes: Note[]; patients: Patient[]; nurses: Nurse[]; handovers: Handover[]; assignedIds: string[] },
  filter: LogFilter,
  query: string,
): LogItem[] {
  const q = query.trim().toLowerCase();
  const items = [...data.notes].sort((a, b) => b.timestamp - a.timestamp).flatMap((note): LogItem[] => {
    const patient = data.patients.find((p) => p.id === note.patientId);
    if (!patient) return [];
    return [{
      note,
      patient,
      author: data.nurses.find((n) => n.id === note.authorId)?.name ?? '',
      holder: holderOf(data.nurses, patient.id)?.name ?? '',
      restricted: !data.assignedIds.includes(patient.id),
      handoverOpen: data.handovers.some((h) => h.patientId === patient.id && h.acknowledgedAt === null),
    }];
  });
  return items.filter((item) => {
    if (filter === 'mine' && item.restricted) return false;
    if (filter === 'review' && !item.handoverOpen) return false;
    if (filter === 'unsynced' && item.note.syncStatus !== 'local') return false;
    if (!q) return true;
    // Restricted entries match room and nurses only: matching hidden text would reveal it.
    const fields = [item.patient.room ?? '', item.author, item.holder];
    if (!item.restricted) fields.push(item.patient.name, item.note.originalText);
    return fields.some((f) => f.toLowerCase().includes(q));
  });
}
