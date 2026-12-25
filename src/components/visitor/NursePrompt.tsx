import { useKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';
import { Modal, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppText, Avatar, PrimaryButton, Screen } from '@/components/ui';
import { copy } from '@/constants/copy';
import type { Visitor } from '@/data/types';
import { returnFocus } from '@/lib/a11y';
import { formatFull } from '@/lib/format';
import { useNurseName } from '@/store/selectors';
import { space } from '@/theme';
import { VoicePlayer } from './VoicePlayer';

export function NursePrompt({ visitor, onClose }: { visitor: Visitor | null; onClose: () => void }) {
  return (
    <Modal visible={!!visitor} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <SafeAreaProvider>{visitor ? <Prompt visitor={visitor} onClose={onClose} /> : null}</SafeAreaProvider>
    </Modal>
  );
}

function Prompt({ visitor: v, onClose }: { visitor: Visitor; onClose: () => void }) {
  useKeepAwake();
  useEffect(() => returnFocus, []);
  const nameOf = useNurseName();
  const { width, height } = useWindowDimensions();
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.body}>
        <Avatar
          name={v.name}
          size={Math.min(width - space.xxl * 2, height * 0.42)}
          photoUri={v.photoUri}
          a11yLabel={v.photoUri ? copy.people.photo(v.name, v.relationship) : copy.people.noPhoto(v.name)}
        />
        <AppText variant="title" style={styles.centred}>{copy.people.promptText(v.name, v.relationship, v.visitPurpose)}</AppText>
        {v.voiceUri ? <View style={styles.voice}><VoicePlayer uri={v.voiceUri} ms={v.voiceMs} name={v.name} /></View> : null}
        <AppText tone="muted" style={styles.centred}>{copy.people.promptSource(nameOf(v.consentRecordedBy), formatFull(v.visitedAt))}</AppText>
      </ScrollView>
      <View style={styles.footer}><PrimaryButton label={copy.common.close} onPress={onClose} /></View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.xxl, padding: space.xxl },
  voice: { alignSelf: 'stretch' },
  centred: { textAlign: 'center' },
  footer: { paddingHorizontal: space.lg, paddingBottom: space.xxxl },
});
