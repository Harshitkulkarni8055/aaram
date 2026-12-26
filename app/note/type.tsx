import { useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TextInput } from 'react-native';
import { ChoosePatient } from '@/components/note/ChoosePatient';
import { LanguageChips } from '@/components/note/LanguageChips';
import { AppText, AskSheet, FormFooter, PrimaryButton, Screen, ScreenHeader, underHeader } from '@/components/ui';
import { copy } from '@/constants/copy';
import type { Draft, Patient } from '@/data/types';
import { typedDraftFor } from '@/lib/draft';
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
  const nurse = useCurrentNurse();
  const draft = useAppStore((s) => typedDraftFor(s.draft, patient.id));
  const { startDraft, updateDraft } = useAppStore.getState();
  const [discarding, setDiscarding] = useState(false);
  const [ask, setAsk] = useState<{ repeat: () => void } | null>(null);
  const firstLanguage = nurse.languages[0];

  useEffect(() => { startDraft(patient.id, 'typed', firstLanguage); }, [patient.id, firstLanguage, startDraft]);

  const text = draft?.text ?? '';
  const language = draft?.language ?? firstLanguage;
  const hasText = text.trim() !== '';
  const edit = (patch: Partial<Draft>) => {
    if (!draft) startDraft(patient.id, 'typed', language);
    updateDraft(patch);
  };
  usePreventRemove(hasText && !discarding, ({ repeat }) => setAsk({ repeat }));

  return (
    <Screen form header={<ScreenHeader title={copy.note.typedTitle} subtitle={withRoom(patient)} icon="close" onBack={leave} />}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <LanguageChips value={language} onChange={(l) => edit({ language: l })} />
          <TextInput
            value={text}
            onChangeText={(t) => edit({ text: t })}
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
        <FormFooter>
          <PrimaryButton label={copy.note.review} disabled={!hasText} onPress={() => router.push('/note/review')} />
        </FormFooter>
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
  body: { padding: space.lg, paddingTop: underHeader, gap: space.lg },
  input: {
    minHeight: 200, padding: space.lg, borderRadius: radius.sm, borderWidth: 1, borderColor: color.field,
    backgroundColor: color.surface, color: color.ink,
  },
});
