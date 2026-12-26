import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useAppStore } from '@/store/useAppStore';
import { SERVER } from './client';
import { refresh } from './server';

const EVERY_MS = 10_000;

// Brings in colleagues' notes and new suggested facts while the app is open.
export function useServerSync(signedIn: boolean) {
  useEffect(() => {
    if (!SERVER || !signedIn) return;
    let running = false; // a slow connection must not start a second load over the first
    const run = async () => {
      if (running || AppState.currentState !== 'active') return;
      running = true;
      await refresh().catch(() => useAppStore.setState({ offline: true }));
      running = false;
    };
    const timer = setInterval(run, EVERY_MS);
    const sub = AppState.addEventListener('change', run);
    return () => { clearInterval(timer); sub.remove(); };
  }, [signedIn]);
}
