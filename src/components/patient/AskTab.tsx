import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { errorMessage } from '@/api/client';
import { languageOf } from '@/api/map';
import { askQuestion } from '@/api/server';
import type { ApiAnswer } from '@/api/types';
import { TriangleAlert } from '@/components/icons';
import { AppText, Card, Field, FieldError, InfoNote, NoteText, PrimaryButton, SectionTitle, StatusPill } from '@/components/ui';
import { copy } from '@/constants/copy';
import type { Patient } from '@/data/types';
import { firstName, formatFull } from '@/lib/format';
import { color, space } from '@/theme';

const t = copy.ask;

export function AskTab({ patient }: { patient: Patient }) {
  const [question, setQuestion] = useState('');
  const [asked, setAsked] = useState('');
  const [answer, setAnswer] = useState<ApiAnswer | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async () => {
    const text = question.trim();
    if (!text || busy) return;
    setBusy(true);
    setAsked(text);
    setAnswer(null);
    setError('');
    try {
      setAnswer(await askQuestion(patient.id, text));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.sections}>
      <View style={styles.gap}>
        <Field label={t.label(firstName(patient.name))} value={question} onChangeText={setQuestion} placeholder={t.hint} placeholderTextColor={color.muted}
          maxLength={500} returnKeyType="send" onSubmitEditing={send} help={t.help} />
        <PrimaryButton label={busy ? t.busy : t.send} disabled={busy || !question.trim()} onPress={send} />
      </View>
      {busy ? <ActivityIndicator size="large" color={color.primary} accessibilityLabel={t.busy} /> : null}
      {error ? <FieldError text={error} /> : null}
      {answer ? <AnswerView question={asked} answer={answer} /> : null}
    </View>
  );
}

function AnswerView({ question, answer }: { question: string; answer: ApiAnswer }) {
  // A fact and its note are one source. The note's own words are shown when there are any.
  const sources = [...new Map([...answer.citations]
    .sort((a, b) => Number(b.card_field_id !== null) - Number(a.card_field_id !== null))
    .map((c) => [c.observation_id, c])).values()];
  return (
    <View style={styles.sections} accessibilityLiveRegion="polite">
      <Card style={styles.gap}>
        <NoteText text={question} language={languageOf(question)} style={{ color: color.muted }} />
        <NoteText strong text={answer.text} language={languageOf(answer.text)} />
        {answer.enough_information ? null : <InfoNote text={t.notNo} />}
        {answer.uses_unconfirmed ? <InfoNote icon={TriangleAlert} text={t.unconfirmed} /> : null}
      </Card>
      {answer.conflicts.length > 0 ? (
        <Card style={[styles.gap, styles.conflict]}>
          <AppText variant="heading" tone="critical" accessibilityRole="header">{t.conflict}</AppText>
          {answer.conflicts.map((c) => c.texts.map((text) => <NoteText key={text} text={text} language={languageOf(text)} />))}
        </Card>
      ) : null}
      {sources.length > 0 ? (
        <View style={styles.gap}>
          <SectionTitle>{t.sources}</SectionTitle>
          {sources.map((c) => (
            <Card key={c.observation_id} style={styles.gap}>
              <StatusPill kind={c.status === 'confirmed' ? 'confirmed' : 'pending'} label={c.status === 'confirmed' ? copy.status.confirmed : copy.status.pending} />
              <NoteText quoted text={c.text} language={languageOf(c.text)} />
              <AppText variant="caption" tone="muted">{copy.recordedBy(c.author_name, formatFull(Date.parse(c.observed_at)))}</AppText>
            </Card>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sections: { gap: space.xxl },
  gap: { gap: space.md },
  conflict: { borderColor: color.critical },
});
