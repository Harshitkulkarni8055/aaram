import { useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChoosePatient } from '@/components/note/ChoosePatient';
import { LanguageChips } from '@/components/note/LanguageChips';
import { AppText, AskSheet, PrimaryButton, Screen, ScreenHeader } from '@/components/ui';
import { copy } from '@/constants/copy';
import type { Patient } from '@/data/types';
import { withRoom } from '@/lib/format';
import { useLeave } from '@/lib/useLeave';
import { useAssignedPatients, useCurrentNurse } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { color, noteType, radius, space } from '@/theme';

const MAX = 1000;

export default function TypeRoute() {
  const { patientId } = useLocalSearchParams<{ patientId?: string }>();
  const patient = useAssignedPatients().find((p) => p.id === patientId);
  return patient ? <TypeNote key={patient.id} patient={patient} /> : <ChoosePatient />;
}

function TypeNote({ patient }: { patient: Patient }) {
  const router = useRouter();
  const leave = useLeave();
  const insets = useSafeAreaInsets();
  const nurse = useCurrentNurse();
  const draft = useAppStore((s) => s.draft);
  const { startDraft, updateDraft } = useAppStore.getState();
  const [discarding, setDiscarding] = useState(false);
  const [ask, setAsk] = useState<{ repeat: () => void } | null>(null);
  const firstLanguage = nurse.languages[0];

  useEffect(() => { startDraft(patient.id, 'typed', firstLanguage); }, [patient.id, firstLanguage, startDraft]);

  const text = draft?.text ?? '';
  const language = draft?.language ?? firstLanguage;
  const hasText = text.trim() !== '';
  usePreventRemove(hasText && !discarding, ({ repeat }) => setAsk({ repeat }));

  return (
    <Screen>
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <ScreenHeader title={copy.note.typedTitle} subtitle={withRoom(patient)} icon="close" onBack={leave} />
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <LanguageChips value={language} onChange={(l) => updateDraft({ language: l })} />
          <TextInput
            value={text}
            onChangeText={(t) => updateDraft({ text: t })}
            placeholder={copy.note.placeholder}
            placeholderTextColor={color.muted}
            accessibilityLabel={copy.note.placeholder}
            autoFocus
            multiline
            autoCorrect={false}
            spellCheck={false}
            maxLength={MAX}
            textAlignVertical="top"
            style={[noteType[language].regular, styles.input]}
          />
          {text.length >= 900 ? <AppText variant="caption" tone="muted">{copy.note.characters(text.length, MAX)}</AppText> : null}
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
          <PrimaryButton label={copy.note.review} disabled={!hasText} onPress={() => router.push('/note/review')} />
        </View>
      </KeyboardAvoidingView>
      <AskSheet
        visible={!!ask}
        title={copy.note.discardTitle}
        body={copy.note.discardBody}
        keepLabel={copy.note.keepEditing}
        actionLabel={copy.note.discard}
        onKeep={() => setAsk(null)}
        onAction={() => { setAsk(null); setDiscarding(true); ask?.repeat(); }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { padding: space.lg, gap: space.lg },
  input: {
    minHeight: 200, padding: space.lg, borderRadius: radius.sm, borderWidth: 1, borderColor: color.border,
    backgroundColor: color.surface, color: color.ink,
  },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm },
});
