import { useIsFocused, useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { Square } from '@/components/icons';
import { useEffect, useRef, useState } from 'react';
import { AppState, ScrollView, StyleSheet, View } from 'react-native';
import { ChoosePatient } from '@/components/note/ChoosePatient';
import { LanguageChips } from '@/components/note/LanguageChips';
import { RecordDot, useSoundLevels, Waveform } from '@/components/note/Waveform';
import { AppText, AskSheet, Press, Screen, ScreenHeader, underHeader } from '@/components/ui';
import { copy } from '@/constants/copy';
import { sampleTranscripts } from '@/data/sampleTranscripts';
import type { Language, Patient } from '@/data/types';
import { COLON_LIFT, formatTimer, withRoom } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { useLeave } from '@/lib/useLeave';
import { useAssignedPatients, useCurrentNurse } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { color, radius, space, type } from '@/theme';

const LIMIT = 120_000;
const SETTLE = 1000;
const TICK = 100;

export default function RecordRoute() {
  const { patientId } = useLocalSearchParams<{ patientId?: string }>();
  const patient = useAssignedPatients().find((p) => p.id === patientId);
  return patient ? <Recorder key={patient.id} patient={patient} /> : <ChoosePatient />;
}

// Simulated. The microphone only moves the waves. Nothing is recorded.
function Recorder({ patient }: { patient: Patient }) {
  const router = useRouter();
  const leave = useLeave();
  const focused = useIsFocused();
  const nurse = useCurrentNurse();
  const [language, setLanguage] = useState<Language>(nurse.languages[0]);
  const [elapsed, setElapsed] = useState(0);
  const [recording, setRecording] = useState(true);
  const [active, setActive] = useState(true);
  const [ask, setAsk] = useState<{ repeat: () => void } | null>(null);
  const finished = useRef(false);

  usePreventRemove(recording, ({ repeat }) => setAsk({ repeat }));

  useEffect(() => { haptics.record(); }, []);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);

  const running = recording && active && focused && !ask;
  const { levels, listening } = useSoundLevels(running);
  useEffect(() => {
    if (!running) return;
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const step = now - last;
      last = now;
      setElapsed((e) => Math.min(LIMIT, e + step));
    }, TICK);
    return () => clearInterval(timer);
  }, [running]);

  const stop = () => {
    if (finished.current) return;
    finished.current = true;
    haptics.record();
    setRecording(false);
  };
  useEffect(() => { if (elapsed >= LIMIT) stop(); }, [elapsed]);

  useEffect(() => {
    // Another screen may have opened on top. Wait, so this note never lands on it.
    if (recording || !finished.current || !focused) return;
    const timer = setTimeout(() => {
      const { startDraft, updateDraft } = useAppStore.getState();
      startDraft(patient.id, 'voice', language);
      updateDraft({ text: sampleTranscripts[language], isSampleTranscript: true });
      router.replace('/note/review');
    }, 600);
    return () => clearTimeout(timer);
  }, [recording, focused, language, patient.id, router]);

  const settled = elapsed >= SETTLE;
  const [minutes, seconds] = formatTimer(elapsed).split(':');
  return (
    <Screen header={<ScreenHeader title={copy.note.voiceTitle} subtitle={withRoom(patient)} icon="close" onBack={leave} />}>
      <ScrollView contentContainerStyle={styles.body}>
        <LanguageChips value={language} onChange={setLanguage} disabled={settled} />
        <View style={styles.middle}>
          <Waveform levels={levels} />
          <View style={styles.timer} accessible accessibilityRole="timer" accessibilityLabel={formatTimer(elapsed)}>
            <AppText variant="hero" maxFontSizeMultiplier={1} style={styles.digits}>{minutes}</AppText>
            <AppText variant="hero" maxFontSizeMultiplier={1} style={styles.colon}>:</AppText>
            <AppText variant="hero" maxFontSizeMultiplier={1} style={styles.digits}>{seconds}</AppText>
          </View>
          <View style={styles.status} accessibilityLiveRegion="polite">
            {recording ? <RecordDot /> : null}
            <AppText variant="bodyStrong">{recording ? copy.note.recording : copy.note.preparing}</AppText>
          </View>
        </View>
        <Press
          onPress={stop}
          disabled={!settled || !recording}
          accessibilityLabel={copy.note.stop}
          accessibilityState={{ disabled: !settled || !recording }}
          style={[styles.stop, (!settled || !recording) && styles.stopOff]}
          pressedStyle={styles.stopPressed}
        >
          <Square size={24} strokeWidth={2} color={settled && recording ? color.onDark : color.muted} fill={settled && recording ? color.onDark : color.muted} />
          <AppText variant="bodyStrong" tone={settled && recording ? 'onDark' : 'muted'} maxFontSizeMultiplier={1.3}>{copy.note.stop}</AppText>
        </Press>
        <AppText tone="muted" style={styles.centred}>{listening ? copy.note.micOn : copy.note.micOff}</AppText>
      </ScrollView>
      <AskSheet
        visible={!!ask}
        title={copy.note.discardTitle}
        body={copy.note.discardBody}
        keepLabel={copy.note.keepEditing}
        actionLabel={copy.note.discard}
        onKeep={() => setAsk(null)}
        onAction={() => { setAsk(null); setRecording(false); ask?.repeat(); }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 1, alignItems: 'center', justifyContent: 'space-between', gap: space.xxl, padding: space.lg, paddingTop: underHeader, paddingBottom: space.xxxl * 2 },
  middle: { alignItems: 'center', gap: space.lg },
  timer: { flexDirection: 'row' },
  digits: { fontVariant: ['tabular-nums'] },
  colon: { paddingHorizontal: space.xs, transform: [{ translateY: -type.hero.fontSize * COLON_LIFT }] },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stop: { width: 88, height: 88, borderRadius: radius.pill, backgroundColor: color.primary, alignItems: 'center', justifyContent: 'center' },
  stopPressed: { backgroundColor: color.primaryPressed },
  stopOff: { backgroundColor: color.border },
  centred: { textAlign: 'center' },
});
