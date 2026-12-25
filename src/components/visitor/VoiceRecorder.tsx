import {
  RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState,
} from 'expo-audio';
import { Mic, Square } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { AppText, PrimaryButton, SecondaryButton } from '@/components/ui';
import { copy } from '@/constants/copy';
import { formatTimer } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { space } from '@/theme';
import { VoicePlayer } from './VoicePlayer';

const LIMIT = 30_000;
const SHORTEST = 1000;
const t = copy.visitor;

export type Voice = { uri: string; ms: number };
type Props = {
  value: Voice | null; name: string; disabled: boolean;
  onChange: (voice: Voice | null) => void; onRecording: (on: boolean) => void;
};

// Records only while the nurse holds the consent of the visitor, and only on a tap.
export function VoiceRecorder({ value, name, disabled, onChange, onRecording }: Props) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 200);
  const [on, setOn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const startedAt = useRef(0);

  const start = async () => {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) {
        setError(t.micDenied);
        return;
      }
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      startedAt.current = Date.now();
      haptics.record();
      setOn(true);
      onRecording(true);
    } catch {
      setError(t.voiceFailed);
    } finally {
      busy.current = false;
    }
  };

  const stop = async () => {
    if (busy.current) return;
    busy.current = true;
    const ms = Math.min(LIMIT, Date.now() - startedAt.current);
    try {
      await recorder.stop();
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
      haptics.record();
      if (!recorder.uri) setError(t.voiceFailed);
      else if (ms < SHORTEST) setError(t.voiceShort);
      else onChange({ uri: recorder.uri, ms });
    } catch {
      setError(t.voiceFailed);
    } finally {
      busy.current = false;
      setOn(false);
      onRecording(false);
    }
  };

  const latestStop = useRef(stop);
  useEffect(() => { latestStop.current = stop; });
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => latestStop.current(), LIMIT);
    // Leaving the app ends the recording instead of listening in the background.
    const sub = AppState.addEventListener('change', (s) => { if (s === 'background') latestStop.current(); });
    return () => { clearTimeout(timer); sub.remove(); };
  }, [on]);

  return (
    <View style={styles.gap}>
      {on ? (
        <PrimaryButton label={`${t.stop}, ${formatTimer(state.durationMillis)}`} a11yLabel={t.stop} icon={Square} onPress={stop} />
      ) : value ? (
        <>
          <VoicePlayer uri={value.uri} ms={value.ms} name={name} />
          <View style={styles.row}>
            <SecondaryButton label={t.again} onPress={start} disabled={disabled} />
            <SecondaryButton label={t.remove} onPress={() => onChange(null)} />
          </View>
        </>
      ) : <SecondaryButton label={t.record} icon={Mic} disabled={disabled} onPress={start} />}
      {error ? <AppText tone="critical" accessibilityLiveRegion="polite">{error}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: space.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
