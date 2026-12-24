import { create } from 'zustand';

type ToastData = { id: number; message: string; onUndo?: () => void };
type ToastStore = {
  toast: ToastData | null;
  show: (message: string, onUndo?: () => void) => void;
  hide: () => void;
};

export const useToast = create<ToastStore>()((set) => ({
  toast: null,
  show: (message, onUndo) => set((s) => ({ toast: { id: (s.toast?.id ?? 0) + 1, message, onUndo } })),
  hide: () => set({ toast: null }),
}));

export const showToast = (message: string, onUndo?: () => void) => useToast.getState().show(message, onUndo);
