import { usePathname } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { type ComponentRef, useEffect, useRef } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';
import { Press } from '@/components/ui/Press';
import { copy } from '@/constants/copy';
import { focusOn } from '@/lib/a11y';
import { haptics } from '@/lib/haptics';
import { useAssignedPatients } from '@/store/selectors';
import { useQuickNote } from '@/store/useQuickNote';
import { color, radius, shadow } from '@/theme';

export function QuickNoteButton({ iconStyle }: { iconStyle: AnimatedStyle<ViewStyle> }) {
  const { open, setOpen } = useQuickNote();
  const pathname = usePathname();
  const patients = useAssignedPatients();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (wasOpen.current && !open) focusOn(ref.current);
    wasOpen.current = open;
  }, [open]);

  const toggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    haptics.open();
    const here = patients.find((p) => pathname === `/patient/${p.id}`);
    setOpen(true, here?.id);
  };

  return (
    <View ref={ref} style={styles.wrap}>
      <Press
        scaleTo="circle"
        onPress={toggle}
        accessibilityLabel={open ? copy.nav.closeQuickNote : copy.nav.quickNote}
        accessibilityHint={open ? undefined : copy.nav.quickNoteHint}
        accessibilityState={{ expanded: open }}
        style={styles.circle}
        pressedStyle={styles.pressed}
      >
        <Animated.View style={iconStyle}>
          <Plus size={28} strokeWidth={2.5} color={color.ink} />
        </Animated.View>
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 6 },
  circle: {
    width: 64, height: 64, borderRadius: radius.pill, backgroundColor: color.brand500,
    alignItems: 'center', justifyContent: 'center', boxShadow: shadow.nav,
  },
  pressed: { backgroundColor: color.brand600 },
});
