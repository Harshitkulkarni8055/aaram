import { type ComponentRef, type ReactNode, useEffect, useRef } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { focusOn, returnFocus } from '@/lib/a11y';
import { color, motion, radius, scrimOpacity, space, tap } from '@/theme';
import { AppText } from './AppText';
import { PrimaryButton, SecondaryButton } from './Buttons';

type Props = { visible: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode };

export function BottomSheet({ visible, ...rest }: Props) {
  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={rest.onClose}>
      {visible ? <SheetBody {...rest} /> : null}
    </Modal>
  );
}

function SheetBody({ title, onClose, children, footer }: Omit<Props, 'visible'>) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const titleRef = useRef<ComponentRef<typeof Text>>(null);
  const progress = useSharedValue(0);
  const drag = useSharedValue(0);

  useEffect(() => {
    progress.set(withSpring(1, motion.panelClose));
    // Give the modal a moment to attach before moving screen reader focus.
    const timer = setTimeout(() => focusOn(titleRef.current), motion.panelClose.duration);
    return () => {
      clearTimeout(timer);
      returnFocus();
    };
  }, [progress]);

  const pan = usePanGesture({
    onUpdate: (e) => { drag.set(Math.max(0, e.translationY)); },
    onDeactivate: (e) => {
      if (e.translationY > 80 || e.velocityY > 800) scheduleOnRN(onClose);
      else drag.set(withSpring(0, motion.panelClose));
    },
  });

  const sheet = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(progress.get(), [0, 1], [height, 0]) + drag.get() }],
  }));
  const scrim = useAnimatedStyle(() => ({ opacity: progress.get() * scrimOpacity }));

  return (
    <GestureHandlerRootView style={styles.root}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrim]}>
        <Pressable style={styles.root} onPress={onClose} accessible={false} />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        style={[styles.sheet, { maxHeight: height * 0.9, paddingBottom: Math.max(insets.bottom, space.lg) }, sheet]}
      >
        <GestureDetector gesture={pan}>
          <View style={styles.handleArea}><View style={styles.handle} /></View>
        </GestureDetector>
        <ScrollView contentContainerStyle={styles.content} bounces={false}>
          <AppText ref={titleRef} variant="title" accessibilityRole="header">{title}</AppText>
          {children}
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </Animated.View>
    </GestureHandlerRootView>
  );
}

type AskProps = {
  visible: boolean; title: string; body: string; keepLabel: string; actionLabel: string;
  onKeep: () => void; onAction: () => void;
};

// The safe answer is the primary button.
export function AskSheet({ visible, title, body, keepLabel, actionLabel, onKeep, onAction }: AskProps) {
  return (
    <BottomSheet
      visible={visible}
      title={title}
      onClose={onKeep}
      footer={(
        <>
          <PrimaryButton label={keepLabel} onPress={onKeep} />
          <SecondaryButton label={actionLabel} onPress={onAction} />
        </>
      )}
    >
      <AppText>{body}</AppText>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrim: { backgroundColor: color.ink },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: color.surface,
    borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg,
  },
  handleArea: { height: tap.min, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 40, height: 4, borderRadius: radius.pill, backgroundColor: color.border },
  content: { paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.md },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.sm },
});
