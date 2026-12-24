import { create } from 'zustand';

type QuickNote = {
  open: boolean;
  patientId: string | null;
  setOpen: (open: boolean, preselectId?: string) => void;
  selectPatient: (id: string) => void;
};

export const useQuickNote = create<QuickNote>()((set) => ({
  open: false,
  patientId: null,
  setOpen: (open, preselectId) => set({ open, patientId: open ? preselectId ?? null : null }),
  selectPatient: (patientId) => set({ patientId }),
}));
