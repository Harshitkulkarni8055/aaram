import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const NAV_HEIGHT = 76;
const TABS = ['/', '/patients', '/log', '/more'];

export const hasNav = (pathname: string) => TABS.includes(pathname) || pathname.startsWith('/patient/');

export function useNavInset() {
  const insets = useSafeAreaInsets();
  return NAV_HEIGHT + Math.max(insets.bottom, 12) + 24;
}
