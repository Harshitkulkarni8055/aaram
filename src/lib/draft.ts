import type { Draft } from '@/data/types';

// There is one draft for the whole app, so Type must check that it is a typed note for this patient.
export const typedDraftFor = (draft: Draft | null, patientId: string): Draft | null =>
  draft?.source === 'typed' && draft.patientId === patientId ? draft : null;
