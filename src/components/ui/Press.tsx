import { useState } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { rememberTrigger } from '@/lib/a11y';
import { motion } from '@/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  pressedStyle?: StyleProp<ViewStyle>;
  scaleTo?: keyof typeof motion.pressScale;
};

export function Press({ style, pressedStyle, scaleTo = 'button', onPress, onPressIn, onPressOut, ...rest }: Props) {
  const [pressed, setPressed] = useState(false);
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...rest}
      onPress={(e) => {
        rememberTrigger(e.currentTarget);
        onPress?.(e);
      }}
      onPressIn={(e) => {
        setPressed(true);
        if (!reduced) scale.set(withTiming(motion.pressScale[scaleTo], motion.press));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        scale.set(withTiming(1, motion.press));
        onPressOut?.(e);
      }}
      style={[style, pressed && pressedStyle, animated]}
    />
  );
}
