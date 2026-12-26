import { requestRecordingPermissionsAsync, setAudioModeAsync, useAudioStream } from 'expo-audio';
import { type RefObject, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, type SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import { soundLevel } from '@/lib/soundLevel';
import type { Sound } from '@/lib/wav';
import { color, motion, radius } from '@/theme';

const MIN = 8;
const MAX = 56;
const BARS = 24;
const flat: number[] = Array(BARS).fill(0);

// Reads how loud the room is while `on`. The sound is kept only in `kept`, when given, and never written to the phone.
export function useSoundLevels(on: boolean, kept?: RefObject<Sound[]>) {
  const levels = useSharedValue(flat);
  const [listening, setListening] = useState(false);
  const { stream } = useAudioStream({
    sampleRate: 16000,
    onBuffer: ({ data, sampleRate, channels }) => {
      const samples = new Float32Array(data);
      levels.set([...levels.get().slice(1), soundLevel(samples)]);
      kept?.current.push({ samples, sampleRate, channels });
    },
  });
  useEffect(() => {
    if (!on || !stream) return; // no stream on web
    let ended = false;
    const start = async () => {
      try {
        const { granted } = await requestRecordingPermissionsAsync();
        if (!granted || ended) return;
        await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
        if (ended) return;
        await stream.start();
        if (ended) stream.stop();
        else setListening(true);
      } catch {
        // No microphone: the waves stay still and the demo carries on.
      }
    };
    start();
    return () => {
      ended = true;
      setListening(false);
      levels.set(flat);
      try { stream.stop(); } catch { /* already released when the screen closed */ }
      setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {});
    };
  }, [on, stream, levels]);
  return { levels, listening };
}

function Bar({ index, levels }: { index: number; levels: SharedValue<number[]> }) {
  const style = useAnimatedStyle(() => ({
    height: withTiming(MIN + levels.get()[index] * (MAX - MIN), { duration: motion.waveform.duration }),
  }));
  return <Animated.View style={[styles.bar, style]} />;
}

// Newest sound on the right. Flat when it is quiet.
export function Waveform({ levels }: { levels: SharedValue<number[]> }) {
  return (
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {flat.map((_, i) => <Bar key={i} index={i} levels={levels} />)}
    </View>
  );
}

export function RecordDot() {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    opacity.set(withRepeat(withTiming(0.35, { duration: motion.recordDot.duration / 2 }), -1, true));
    return () => cancelAnimation(opacity);
  }, [reduced, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.View style={[styles.dot, style]} />;
}

const styles = StyleSheet.create({
  row: { height: MAX, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  bar: { width: 4, borderRadius: radius.pill, backgroundColor: color.primary },
  dot: { width: 12, height: 12, borderRadius: radius.pill, backgroundColor: color.critical },
});
