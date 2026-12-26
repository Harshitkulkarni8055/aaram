import { Redirect, Stack, usePreventRemove, useRouter } from 'expo-router';
import { CircleCheck, TriangleAlert } from '@/components/icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { errorMessage, SERVER } from '@/api/client';
import { sendNote } from '@/api/server';
import { ProposalRow } from '@/components/note/ProposalRow';
import { AppText, AskSheet, FormFooter, InfoNote, PrimaryButton, Screen, ScreenHeader, SecondaryButton, SectionTitle, TextButton, underHeader } from '@/components/ui';
import { copy } from '@/constants/copy';
import { sampleTranscripts } from '@/data/sampleTranscripts';
import type { Proposal } from '@/data/types';
import { medicalFirst } from '@/lib/facts';
import { formatTime, withRoom } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { makeId, makeUuid } from '@/lib/id';
import { parseNote } from '@/lib/parseNote';
import { mergeProposals } from '@/lib/proposals';
import { useLeave } from '@/lib/useLeave';
import { useAppStore } from '@/store/useAppStore';
import { showToast } from '@/store/useToast';
import { color, noteType, radius, space } from '@/theme';

function parseDraft() {
  const { draft, updateDraft } = useAppStore.getState();
  if (!draft || SERVER) return; // with a server, AI suggests the facts after saving
  updateDraft({ proposals: mergeProposals(draft.proposals, parseNote(draft.text, draft.language), () => makeId('p')) });
}

export default function Review() {
  const router = useRouter();
  const leave = useLeave();
  const draft = useAppStore((s) => s.draft);
  const patients = useAppStore((s) => s.patients);
  const nurseId = useAppStore((s) => s.currentNurseId);
  const { updateDraft, saveNote, clearDraft } = useAppStore.getState();
  const [savedNoteId, setSavedNoteId] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [ask, setAsk] = useState<{ repeat: () => void } | null>(null);
  const [askReplace, setAskReplace] = useState(false);
  const parseTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const sent = useRef({ text: '', id: '', at: '' }); // reused when the same text is sent again, so it is saved once
  const discarded = useRef(false);

  const voice = draft?.source === 'voice';
  const hasText = !!draft?.text.trim();
  // A typed note goes back to Type with its draft, so only voice notes are guarded here.
  const disablePrevention = usePreventRemove(voice && hasText && !savedNoteId && !leaving, ({ repeat }) => setAsk({ repeat }));

  useEffect(() => {
    parseDraft();
    return () => {
      clearTimeout(parseTimer.current);
      if (discarded.current) clearDraft();
    };
  }, [clearDraft]);

  // Only after the saved screen is showing: without a draft, this screen goes to Home.
  useEffect(() => { if (savedNoteId) clearDraft(); }, [savedNoteId, clearDraft]);

  const ordered = useMemo(() => [...(draft?.proposals ?? [])].sort(medicalFirst), [draft?.proposals]);

  if (savedNoteId) return <Saved noteId={savedNoteId} />;
  const patient = patients.find((p) => p.id === draft?.patientId);
  if (!draft || !patient) return leaving ? null : <Redirect href="/" />;

  const edit = (text: string) => {
    updateDraft({ text });
    clearTimeout(parseTimer.current);
    parseTimer.current = setTimeout(parseDraft, 300);
  };
  const change = (id: string, patch: Partial<Proposal>) => {
    haptics.select();
    updateDraft({ proposals: draft.proposals.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
  };
  const saveOnServer = async () => {
    setBusy(true);
    if (sent.current.text !== draft.text) sent.current = { text: draft.text, id: makeUuid(), at: new Date().toISOString() };
    try {
      const id = await sendNote(draft, sent.current.id, sent.current.at);
      haptics.success();
      setSavedNoteId(id);
    } catch (e) {
      showToast(errorMessage(e)); // the text stays on the screen, ready to send again
      saving.current = false;
    }
    setBusy(false);
  };
  const save = () => {
    if (saving.current) return;
    saving.current = true;
    clearTimeout(parseTimer.current);
    if (SERVER) return void saveOnServer();
    parseDraft(); // saved proposals always match the saved text
    const id = saveNote();
    if (id) {
      haptics.success();
      setSavedNoteId(id);
    } else saving.current = false;
  };
  const recordAgain = () => {
    setAskReplace(false);
    setLeaving(true);
    disablePrevention();
    router.replace(`/note/record?patientId=${patient.id}`);
  };
  const edited = !draft.isSampleTranscript || draft.text !== sampleTranscripts[draft.language];
  const confirmed = draft.proposals.filter((p) => p.status === 'accepted').length;
  const pending = draft.proposals.filter((p) => p.status === 'pending').length;

  return (
    <Screen form header={<ScreenHeader title={copy.note.reviewTitle} subtitle={withRoom(patient)} onBack={leave} />}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {voice ? <InfoNote icon={SERVER ? TriangleAlert : undefined} text={draft.isSampleTranscript ? copy.sampleTranscript : copy.note.fromVoice} /> : null}
          <View style={styles.gap}>
            <View style={styles.titleRow}>
              <SectionTitle>{copy.note.original}</SectionTitle>
              {voice ? (
                <TextButton label={copy.note.recordAgain} onPress={() => (edited && hasText ? setAskReplace(true) : recordAgain())} />
              ) : null}
            </View>
            <TextInput
              value={draft.text}
              onChangeText={edit}
              accessibilityLabel={copy.note.original}
              multiline
              editable={!busy}
              autoCorrect={false}
              spellCheck={false}
              maxLength={1000}
              textAlignVertical="top"
              style={[noteType[draft.language].regular, styles.input]}
            />
          </View>
          {hasText && SERVER ? <InfoNote text={copy.note.aiLater} /> : hasText ? (
            <View style={styles.gap}>
              <SectionTitle>{copy.note.says}</SectionTitle>
              <AppText tone="muted">{copy.note.rules}</AppText>
              {ordered.map((p) => (
                <ProposalRow
                  key={p.id}
                  proposal={p}
                  language={draft.language}
                  onDecide={(status) => change(p.id, status === 'pending'
                    ? { status, decidedBy: null, decidedAt: null }
                    : { status, decidedBy: nurseId, decidedAt: Date.now() })}
                  onCategory={(category) => change(p.id, {
                    category, needsManualCategory: false, status: 'pending', decidedBy: null, decidedAt: null,
                  })}
                />
              ))}
            </View>
          ) : <AppText>{copy.note.empty}</AppText>}
        </ScrollView>
        <FormFooter>
          {hasText && !SERVER ? <AppText tone="muted" style={styles.centred}>{copy.note.tally(confirmed, pending)}</AppText> : null}
          <PrimaryButton label={busy ? copy.note.saving : copy.note.save} disabled={!hasText || busy} onPress={save} />
        </FormFooter>
      <AskSheet
        visible={!!ask}
        title={copy.note.discardTitle}
        body={copy.note.discardBody}
        keepLabel={copy.note.keepEditing}
        actionLabel={copy.note.discard}
        onKeep={() => setAsk(null)}
        onAction={() => { discarded.current = true; setAsk(null); setLeaving(true); ask?.repeat(); }}
      />
      <AskSheet
        visible={askReplace}
        title={copy.note.replaceTitle}
        body={copy.note.replaceBody}
        keepLabel={copy.note.keepText}
        actionLabel={copy.note.recordAgain}
        onKeep={() => setAskReplace(false)}
        onAction={recordAgain}
      />
    </Screen>
  );
}

function Saved({ noteId }: { noteId: string }) {
  const router = useRouter();
  const note = useAppStore((s) => s.notes.find((n) => n.id === noteId));
  const patient = useAppStore((s) => s.patients.find((p) => p.id === note?.patientId));

  const done = useCallback(() => {
    router.dismissTo('/');
  }, [router]);

  // Back leaves the finished note instead of returning to an empty form.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { done(); return true; });
    return () => sub.remove();
  }, [done]);

  if (!note || !patient) return <Redirect href="/" />;
  const pending = note.proposals.filter((p) => p.status === 'pending').length;
  const timeline = () => {
    if (router.canDismiss()) router.dismissAll();
    router.push(`/patient/${patient.id}?tab=timeline`);
  };
  return (
    <Screen>
      <Stack.Screen options={{ gestureEnabled: false }} />
      <View style={styles.saved} accessibilityLiveRegion="polite">
        <View style={styles.savedIcon}><CircleCheck size={40} strokeWidth={2} color={color.confirmed} /></View>
        <AppText variant="title" accessibilityRole="header">{copy.note.saved}</AppText>
        <AppText style={styles.centred}>{patient.name} · {formatTime(note.timestamp)}</AppText>
        <AppText tone="muted" style={styles.centred}>
          {note.syncStatus === 'local' ? copy.note.savedLocal : copy.note.savedSynced}
          {pending > 0 ? ` ${copy.note.needConfirmation(pending)}` : SERVER ? ` ${copy.note.aiNow}` : ''}
        </AppText>
      </View>
      <FormFooter>
        <PrimaryButton label={copy.note.viewTimeline} onPress={timeline} />
        <SecondaryButton label={copy.note.done} onPress={done} />
      </FormFooter>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { padding: space.lg, paddingTop: underHeader, gap: space.xxl },
  gap: { gap: space.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  input: {
    minHeight: 96, padding: space.lg, borderRadius: radius.sm, borderWidth: 1, borderColor: color.field,
    backgroundColor: color.surface, color: color.ink,
  },
  centred: { textAlign: 'center' },
  saved: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.xxl },
  savedIcon: { width: 88, height: 88, borderRadius: radius.pill, backgroundColor: color.confirmedBg, alignItems: 'center', justifyContent: 'center' },
});
