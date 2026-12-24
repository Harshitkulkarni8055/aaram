import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hasNav, NAV_HEIGHT } from '@/components/nav/useNavInset';
import { copy } from '@/constants/copy';
import { announce } from '@/lib/a11y';
import { useToast } from '@/store/useToast';
import { color, motion, radius, shadow, space } from '@/theme';
import { AppText } from './AppText';
import { TextButton } from './Buttons';

export function ToastHost() {
  const { toast, hide } = useToast();
  const insets = useSafeAreaInsets();
  const nav = hasNav(usePathname());

  useEffect(() => {
    if (!toast) return;
    announce(toast.message);
    const timer = setTimeout(hide, toast.onUndo ? 5000 : 3000);
    return () => clearTimeout(timer);
  }, [toast, hide]);

  if (!toast) return null;
  const { onUndo } = toast;
  const bottom = Math.max(insets.bottom, 12) + (nav ? NAV_HEIGHT + 16 : 16);
  return (
    <Animated.View
      key={toast.id}
      entering={FadeIn.duration(motion.fade.duration)}
      exiting={FadeOut.duration(motion.fade.duration)}
      style={[styles.toast, { bottom }]}
    >
      <AppText variant="bodyStrong" tone="onDark" style={styles.text}>{toast.message}</AppText>
      {onUndo ? <TextButton label={copy.common.undo} tone="onDark" onPress={() => { onUndo(); hide(); }} /> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute', left: space.lg, right: space.lg, minHeight: 56, flexDirection: 'row', alignItems: 'center',
    gap: space.md, paddingHorizontal: space.lg, borderRadius: radius.md, backgroundColor: color.ink, boxShadow: shadow.nav,
  },
  text: { flex: 1, paddingVertical: space.md },
});
