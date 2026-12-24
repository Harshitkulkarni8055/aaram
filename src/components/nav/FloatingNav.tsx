import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { BackHandler, Keyboard, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuickNote } from '@/store/useQuickNote';
import { color, motion, scrimOpacity, shadow } from '@/theme';
import { QuickNoteButton } from './QuickNoteButton';
import { QuickNotePanel } from './QuickNotePanel';
import { TabRow } from './TabRow';
import { hasNav, NAV_HEIGHT } from './useNavInset';

export function FloatingNav() {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const pathname = usePathname();
  const { open, setOpen } = useQuickNote();
  const progress = useSharedValue(0);
  const hidden = useSharedValue(0);

  const margin = width < 360 ? 8 : 12;
  const bottom = Math.max(insets.bottom, 12);
  const pillWidth = width - margin * 2 - 8 - 64;
  const panelHeight = 280 + Math.round(106 * (Math.min(fontScale, 1.3) - 1));

  useEffect(() => {
    progress.set(withSpring(open ? 1 : 0, open ? motion.panelOpen : motion.panelClose));
  }, [open, progress]);

  useEffect(() => { setOpen(false); }, [pathname, setOpen]);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpen(false);
      return true; // handled: do not leave the screen
    });
    return () => sub.remove();
  }, [open, setOpen]);

  // The bar never rides up on top of the keyboard.
  useEffect(() => {
    const move = (to: number) => () => hidden.set(withTiming(to, motion.navHide));
    const show = Keyboard.addListener('keyboardDidShow', move(1));
    const hide = Keyboard.addListener('keyboardDidHide', move(0));
    return () => { show.remove(); hide.remove(); };
  }, [hidden]);

  const dock = useAnimatedStyle(() => ({
    opacity: 1 - hidden.get(),
    transform: [{ translateY: hidden.get() * (NAV_HEIGHT + bottom) }],
  }));
  const shell = useAnimatedStyle(() => ({
    height: interpolate(progress.get(), [0, 1], [NAV_HEIGHT, panelHeight]),
    borderRadius: interpolate(progress.get(), [0, 1], [38, 24]),
  }));
  const tabs = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.35], [1, 0], Extrapolation.CLAMP),
  }));
  const panel = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0.4, 0.85], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(progress.get(), [0, 1], [12, 0], Extrapolation.CLAMP) }],
  }));
  const plus = useAnimatedStyle(() => ({
    transform: [{ rotate: `${interpolate(progress.get(), [0, 1], [0, 45])}deg` }],
  }));
  const scrim = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 1], [0, scrimOpacity], Extrapolation.CLAMP),
  }));

  if (!hasNav(pathname)) return null;

  return (
    <View style={[StyleSheet.absoluteFill, styles.passThrough]} accessibilityViewIsModal={open}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, { pointerEvents: open ? 'auto' : 'none' }, scrim]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} accessible={false} />
      </Animated.View>

      <Animated.View style={[styles.dock, { left: margin, right: margin, bottom }, dock]}>
        <Animated.View style={[styles.shell, { width: pillWidth }, shell]}>
          <Animated.View
            style={[styles.tabs, { pointerEvents: open ? 'none' : 'auto' }, tabs]}
            accessibilityElementsHidden={open}
            importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}
          >
            <TabRow />
          </Animated.View>
          <Animated.View
            style={[styles.panel, { height: panelHeight, pointerEvents: open ? 'auto' : 'none' }, panel]}
            accessibilityElementsHidden={!open}
            importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
          >
            <QuickNotePanel />
          </Animated.View>
        </Animated.View>
        <QuickNoteButton iconStyle={plus} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  passThrough: { pointerEvents: 'box-none' },
  scrim: { backgroundColor: color.ink },
  dock: { position: 'absolute', flexDirection: 'row', alignItems: 'flex-end', gap: 8, pointerEvents: 'box-none' },
  shell: { backgroundColor: color.navBg, overflow: 'hidden', borderWidth: 1, borderColor: color.navTile, boxShadow: shadow.nav },
  // -1 lines the content up with the outer edge of the 1 px border.
  tabs: { position: 'absolute', left: -1, right: -1, bottom: -1, height: NAV_HEIGHT },
  panel: { position: 'absolute', left: -1, right: -1, bottom: -1 },
});
