import type { Handover, Note, Nurse, Proposal } from '@/data/types';

export type Change = { note: Note; accepted: Proposal[]; pending: Proposal[] };

export function changesSince(notes: Note[], patientId: string, since: number): Change[] {
  return notes
    .filter((n) => n.patientId === patientId && n.timestamp > since)
    .sort((a, b) => b.timestamp - a.timestamp)
    .map((note) => ({
      note,
      accepted: note.proposals.filter((p) => p.status === 'accepted'),
      pending: note.proposals.filter((p) => p.status === 'pending'),
    }));
}

// Everything since the last handover someone acknowledged; 0 means show all.
export function sinceForPatient(handovers: Handover[], patientId: string): number {
  return Math.max(0, ...handovers
    .filter((h) => h.patientId === patientId && h.acknowledgedAt !== null)
    .map((h) => h.shiftEndAt));
}

// Still waiting: neither acknowledged nor rejected.
export const isOpen = (h: Handover) => h.acknowledgedAt === null && h.rejectedAt === null;

// Only a handover from a colleague can go back, and only once.
export const canReject = (h: Handover, nurseId: string) =>
  isOpen(h) && !h.returned && h.fromId !== null && h.fromId !== nurseId;

export const holderOf = (nurses: Nurse[], patientId: string): Nurse | undefined =>
  nurses.find((n) => n.assignedPatientIds.includes(patientId));

// Each patient has one assigned nurse, so handing over also moves the right to make changes.
export function moveAssignment(nurses: Nurse[], patientIds: string[], toId: string): Nurse[] {
  return nurses.map((n) => {
    const kept = n.assignedPatientIds.filter((id) => !patientIds.includes(id));
    return { ...n, assignedPatientIds: n.id === toId ? [...kept, ...patientIds] : kept };
  });
}

export function openHandover(handovers: Handover[], patientId: string): Handover | undefined {
  return handovers
    .filter((h) => h.patientId === patientId && isOpen(h))
    .sort((a, b) => b.shiftEndAt - a.shiftEndAt)[0];
}

export function lastAcknowledged(handovers: Handover[], patientId: string): Handover | undefined {
  return handovers
    .filter((h) => h.patientId === patientId && h.acknowledgedAt !== null)
    .sort((a, b) => b.shiftEndAt - a.shiftEndAt)[0];
}
