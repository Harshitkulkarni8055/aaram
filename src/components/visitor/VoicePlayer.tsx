import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Pause, Play } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Press } from '@/components/ui';
import { copy } from '@/constants/copy';
import { firstName, formatTimer } from '@/lib/format';
import { color, radius, space } from '@/theme';

type Props = { uri: string; ms: number; name: string };

export function VoicePlayer({ uri, ms, name }: Props) {
  const player = useAudioPlayer(uri, { updateInterval: 100 });
  const status = useAudioPlayerStatus(player);
  const [failed, setFailed] = useState(false);
  const total = ms / 1000;
  const at = Math.min(status.currentTime, total);
  const label = status.playing ? copy.people.pause : copy.people.play(firstName(name));

  const toggle = async () => {
    setFailed(false);
    try {
      if (status.playing) {
        player.pause();
        return;
      }
      // Heard even when the phone is on silent.
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
      if (status.didJustFinish || at >= total - 0.2) await player.seekTo(0);
      player.play();
    } catch {
      setFailed(true);
    }
  };

  return (
    <View>
      <Press onPress={toggle} accessibilityLabel={label} style={styles.player} pressedStyle={styles.pressed}>
        <View style={styles.circle}>
          {status.playing
            ? <Pause size={22} strokeWidth={2} color={color.ink} fill={color.ink} />
            : <Play size={22} strokeWidth={2} color={color.ink} fill={color.ink} style={styles.play} />}
        </View>
        <View style={styles.middle}>
          <AppText variant="bodyStrong">{label}</AppText>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${total > 0 ? (at / total) * 100 : 0}%` }]} />
          </View>
        </View>
        <AppText variant="caption" tone="muted" style={styles.time}>{formatTimer(status.playing ? at * 1000 : ms)}</AppText>
      </Press>
      {failed ? <AppText tone="critical" accessibilityLiveRegion="polite">{copy.people.playFailed}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  player: {
    minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.sm, paddingRight: space.lg,
    borderRadius: radius.pill, backgroundColor: color.brand50,
  },
  pressed: { backgroundColor: color.brand200 },
  circle: { width: 48, height: 48, borderRadius: radius.pill, backgroundColor: color.brand500, alignItems: 'center', justifyContent: 'center' },
  play: { marginLeft: 2 }, // a triangle looks centred slightly towards its point
  middle: { flex: 1, gap: space.xs },
  track: { height: 4, borderRadius: radius.pill, backgroundColor: color.brand200, overflow: 'hidden' },
  fill: { height: 4, borderRadius: radius.pill, backgroundColor: color.brand700 },
  time: { fontVariant: ['tabular-nums'] },
});
