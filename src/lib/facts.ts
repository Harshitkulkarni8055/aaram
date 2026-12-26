import type { Category, Handover, HandoverRequest, Note, Patient, Proposal } from '@/data/types';
import { isOpen } from './handover';

export const needsConfirmation = (p: Proposal) => p.status === 'pending';

export type Fact = { note: Note; proposal: Proposal };

const newestFirst = (a: Note, b: Note) => b.timestamp - a.timestamp;

function factsFor(notes: Note[], patientId: string, keep: (p: Proposal) => boolean): Fact[] {
  return notes
    .filter((n) => n.patientId === patientId)
    .sort(newestFirst)
    .flatMap((note) => note.proposals.filter(keep).map((proposal) => ({ note, proposal })));
}

export const pendingFacts = (notes: Note[], patientId: string) =>
  factsFor(notes, patientId, needsConfirmation);

export const confirmedFacts = (notes: Note[], patientId: string, categories: Category[]) =>
  factsFor(notes, patientId, (p) => p.status === 'accepted' && categories.includes(p.category));

export function todoCount(notes: Note[], handovers: Handover[], patientId: string): number {
  const waiting = handovers.some((h) => h.patientId === patientId && isOpen(h));
  return pendingFacts(notes, patientId).length + (waiting ? 1 : 0);
}

export const doneCount = (notes: Note[], patientId: string) =>
  factsFor(notes, patientId, (p) => p.status === 'accepted').length;

export type AttentionItem =
  | { kind: 'handover'; id: string; patient: Patient; at: number; returned: boolean }
  | { kind: 'request'; id: string; patient: Patient; at: number; byId: string }
  | { kind: 'flag'; id: string; patient: Patient; at: number; fact: Fact };

// Unacknowledged handovers first, then handover requests, then pending flags; newest first within each group.
export function attentionItems(
  patients: Patient[], notes: Note[], handovers: Handover[], requests: HandoverRequest[] = [],
): AttentionItem[] {
  const waiting = patients.flatMap((patient) =>
    handovers
      .filter((h) => h.patientId === patient.id && isOpen(h))
      .slice(0, 1)
      .map((h) => ({ kind: 'handover' as const, id: h.id, patient, at: h.shiftEndAt, returned: h.returned })),
  );
  const asked = patients.flatMap((patient) =>
    requests
      .filter((r) => r.patientId === patient.id)
      .map((r) => ({ kind: 'request' as const, id: r.id, patient, at: r.at, byId: r.byId })),
  );
  const flags = patients.flatMap((patient) =>
    pendingFacts(notes, patient.id).map((fact) => ({
      kind: 'flag' as const, id: fact.proposal.id, patient, at: fact.note.timestamp, fact,
    })),
  );
  const byTime = (a: { at: number }, b: { at: number }) => b.at - a.at;
  return [...waiting.sort(byTime), ...asked.sort(byTime), ...flags.sort(byTime)];
}

// Notes with a medication, allergy or uncategorised item are never clamped.
export const mustShowInFull = (note: Note) =>
  note.proposals.some((p) => p.category === 'medication' || p.category === 'allergy' || p.needsManualCategory);

const MEDICAL_ORDER: Partial<Record<Category, number>> = { allergy: 0, medication: 1 };
export const medicalFirst = (a: { category: Category }, b: { category: Category }) =>
  (MEDICAL_ORDER[a.category] ?? 2) - (MEDICAL_ORDER[b.category] ?? 2);
