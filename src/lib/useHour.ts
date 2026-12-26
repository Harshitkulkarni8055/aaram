import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

const HOUR = 3_600_000;

// The hour now. It moves on by itself while a screen stays open, and catches up when the app comes back.
export function useHour(): number {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      const now = new Date();
      setHour(now.getHours());
      const past = (now.getMinutes() * 60 + now.getSeconds()) * 1000 + now.getMilliseconds();
      timer = setTimeout(update, HOUR - past);
    };
    update();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') update(); });
    return () => { clearTimeout(timer); sub.remove(); };
  }, []);
  return hour;
}
