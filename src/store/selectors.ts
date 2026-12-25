import { useMemo } from 'react';
import { attentionItems } from '@/lib/facts';
import { useAppStore } from './useAppStore';

// Select raw slices, then derive with useMemo. A selector that builds a new array loops forever.
export function useCurrentNurse() {
  const nurses = useAppStore((s) => s.nurses);
  const id = useAppStore((s) => s.currentNurseId);
  return nurses.find((n) => n.id === id) ?? nurses[0];
}

export function useAssignedPatients() {
  const nurse = useCurrentNurse();
  const patients = useAppStore((s) => s.patients);
  return useMemo(() => patients.filter((p) => nurse.assignedPatientIds.includes(p.id)), [patients, nurse]);
}

export function useAttention() {
  const patients = useAssignedPatients();
  const notes = useAppStore((s) => s.notes);
  const handovers = useAppStore((s) => s.handovers);
  const requests = useAppStore((s) => s.requests);
  return useMemo(() => attentionItems(patients, notes, handovers, requests), [patients, notes, handovers, requests]);
}

export function useNurseName() {
  const nurses = useAppStore((s) => s.nurses);
  return useMemo(() => (id: string | null) => nurses.find((n) => n.id === id)?.name ?? '', [nurses]);
}
