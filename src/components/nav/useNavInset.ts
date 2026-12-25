import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const NAV_HEIGHT = 64;
export const NAV_OPEN_HEIGHT = 80; // the same row with its labels showing
const TABS = ['/', '/patients', '/log', '/more'];

export const hasNav = (pathname: string) => TABS.includes(pathname) || pathname.startsWith('/patient/');

export function useNavInset() {
  const insets = useSafeAreaInsets();
  return NAV_HEIGHT + Math.max(insets.bottom, 12) + 24;
}
