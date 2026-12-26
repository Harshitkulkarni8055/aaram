import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { errorMessage } from '@/api/client';
import { languageOf } from '@/api/map';
import { advanceHandover, type HandoverRequest, lastDraft, writeHandover } from '@/api/server';
import type { ApiHandover } from '@/api/types';
import { TriangleAlert, UsersRound } from '@/components/icons';
import {
  AppText, Card, ChoiceChips, EmptyState, FieldError, FormFooter, InfoNote, NoteText, PrimaryButton, Screen, ScreenHeader, SectionTitle, TextButton, underHeader,
} from '@/components/ui';
import { copy } from '@/constants/copy';
import { firstName } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { makeUuid } from '@/lib/id';
import { useLeave } from '@/lib/useLeave';
import { useAssignedPatients, useCurrentNurse } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { showToast } from '@/store/useToast';
import { color, space } from '@/theme';

const t = copy.aiHandover;
const HOUR = 3_600_000;
const HOURS = ['8', '12', '24'] as const;
type Hours = (typeof HOURS)[number];

// The AI writes a draft from the notes of the shift. Nothing is handed over until this nurse has read it and confirms.
export function AiHandover() {
  const params = useLocalSearchParams<{ patientId?: string }>();
  const router = useRouter();
  const leave = useLeave();
  const nurse = useCurrentNurse();
  const patients = useAssignedPatients();
  const nurses = useAppStore((s) => s.nurses);
  const [patientId, setPatientId] = useState<string | null>(params.patientId ?? null);
  const [hours, setHours] = useState<Hours>('12');
  const [toId, setToId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ApiHandover | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  // Sent again unchanged after a failure, so one request never makes two drafts.
  const request = useRef<HandoverRequest | null>(null);
  const working = useRef(false);

  const patient = patients.find((p) => p.id === patientId);
  const others = nurses.filter((n) => n.id !== nurse.id && !!patientId && n.assignedPatientIds.includes(patientId));

  // A draft from earlier that was never confirmed is offered again.
  useEffect(() => {
    if (!patientId) return;
    let current = true;
    lastDraft(patientId).then((d) => { if (current && !working.current) setDraft(d); }).catch(() => {});
    return () => { current = false; };
  }, [patientId]);

  const change = (apply: () => void) => {
    request.current = null;
    setMessage('');
    apply();
  };
  const run = async (task: () => Promise<void>) => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setMessage('');
    try {
      await task();
    } catch (e) {
      setMessage(errorMessage(e));
    } finally {
      working.current = false;
      setBusy(false);
    }
  };

  const write = () => run(async () => {
    if (!patientId) return;
    const now = Date.now();
    request.current ??= {
      generation_id: makeUuid(), period_start: new Date(now - Number(hours) * HOUR).toISOString(), period_end: new Date(now).toISOString(),
      ...(toId ? { incoming_nurse_id: toId } : {}),
    };
    const made = await writeHandover(patientId, request.current);
    request.current = null;
    setDraft(made);
    if (!made) setMessage(t.nothing);
  });
  const confirm = () => run(async () => {
    if (!draft) return;
    await advanceHandover(draft.patient_id, draft.id, 'confirm');
    haptics.success();
    router.dismissTo('/');
    showToast(t.done(draft.incoming_nurse_name ? firstName(draft.incoming_nurse_name) : null));
  });

  return (
    <Screen form header={<ScreenHeader title={copy.handover.title} icon="close" onBack={leave} />}>
      {patients.length === 0 ? <EmptyState icon={UsersRound} title={copy.handover.none} /> : (
        <>
          <ScrollView contentContainerStyle={styles.body}>
            {draft && patient ? (
              <>
                <View style={styles.gap}>
                  <SectionTitle>{t.draftFor(patient.name)}</SectionTitle>
                  <AppText tone="muted">{t.to(draft.incoming_nurse_name)}</AppText>
                  <InfoNote icon={TriangleAlert} text={t.check} />
                </View>
                {draft.items.map((item, i) => (
                  <Card key={`${i}-${item.source_observation_ids[0]}`} style={item.text.startsWith('Unconfirmed:') ? styles.unconfirmed : null}>
                    <NoteText text={item.text} language={languageOf(item.text)} />
                  </Card>
                ))}
                {draft.items.length === 0 ? <Card><NoteText text={draft.summary} language={languageOf(draft.summary)} /></Card> : null}
              </>
            ) : (
              <>
                <Choice title={copy.handover.who}>
                  <ChoiceChips disabled={busy} options={patients.map((p) => ({ value: p.id, label: p.name }))} value={patientId}
                    onChange={(id) => change(() => { setPatientId(id); setToId(null); })} />
                </Choice>
                <Choice title={t.period}>
                  <ChoiceChips disabled={busy} options={HOURS.map((h) => ({ value: h, label: t.hours(h) }))} value={hours} onChange={(h) => change(() => setHours(h))} />
                </Choice>
                {patient ? (
                  <Choice title={copy.handover.to}>
                    <ChoiceChips disabled={busy} options={[{ value: '', label: t.anyone }, ...others.map((n) => ({ value: n.id, label: n.name }))]} value={toId ?? ''}
                      onChange={(id) => change(() => setToId(id || null))} />
                  </Choice>
                ) : null}
                {patient && others.length === 0 ? <InfoNote icon={TriangleAlert} text={t.noOne} /> : null}
                {busy ? <ActivityIndicator size="large" color={color.primary} accessibilityLabel={t.busy} /> : null}
              </>
            )}
          </ScrollView>
          <FormFooter>
            {message ? <FieldError text={message} /> : null}
            {draft ? (
              <>
                <PrimaryButton label={busy ? t.sending : t.confirm} disabled={busy} onPress={confirm} />
                {busy ? null : <TextButton label={t.again} onPress={() => change(() => setDraft(null))} />}
              </>
            ) : <PrimaryButton label={busy ? t.busy : t.write} disabled={busy || !patient} onPress={write} />}
          </FormFooter>
        </>
      )}
    </Screen>
  );
}

function Choice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.gap} accessibilityRole="radiogroup" accessibilityLabel={title}>
      <SectionTitle>{title}</SectionTitle>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.lg, paddingTop: underHeader, gap: space.xl },
  gap: { gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  unconfirmed: { backgroundColor: color.pendingBg },
});
