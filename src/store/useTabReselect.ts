import { useEffect, useRef } from 'react';
import { create } from 'zustand';

export type TabHref = '/' | '/patients' | '/log' | '/more';

type Reselect = { tab: TabHref | null; count: number; reselect: (tab: TabHref) => void };

export const useTabReselect = create<Reselect>()((set) => ({
  tab: null,
  count: 0,
  reselect: (tab) => set((s) => ({ tab, count: s.count + 1 })),
}));

// Runs onReselect each time the already active tab is tapped again.
export function useOnTabReselect(tab: TabHref, onReselect: () => void) {
  const latest = useRef(onReselect);
  useEffect(() => { latest.current = onReselect; });
  useEffect(
    () => useTabReselect.subscribe((s, prev) => {
      if (s.count !== prev.count && s.tab === tab) latest.current();
    }),
    [tab],
  );
}
