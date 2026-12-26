import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { errorMessage } from '@/api/client';
import { emailContactAgain, recordCall } from '@/api/server';
import { Plus, UsersRound } from '@/components/icons';
import {
  AppText, BottomSheet, Card, EmptyState, InfoNote, PrimaryButton, SecondaryButton, SectionTitle, StatusPill, TextButton,
} from '@/components/ui';
import { copy } from '@/constants/copy';
import type { Patient, VisitorCheck } from '@/data/types';
import { formatStampInline } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { showToast } from '@/store/useToast';
import { space } from '@/theme';
import { FirstContactCard } from './FirstContactCard';

const t = copy.contact;
const pill = { not_checked: 'pending', waiting: 'pending', approved: 'confirmed', refused: 'rejected' } as const;

function detail(v: VisitorCheck): string {
  if (v.status === 'not_checked') return '';
  if (v.status === 'waiting') {
    if (!v.emailSent) return t.notSent;
    return v.expiresAt !== null && v.expiresAt <= Date.now() ? t.expired : t.asked(v.contactName);
  }
  const time = formatStampInline(v.checkedAt ?? v.addedAt);
  return v.calledBy ? t.byPhone(v.contactName, v.calledBy, time) : t.byEmail(v.contactName, time);
}

// The connected People tab: which visitors the patient's first contact knows.
export function VisitorChecks({ patient }: { patient: Patient }) {
  const router = useRouter();
  const checks = useAppStore((s) => s.checks);
  const contact = useAppStore((s) => s.contacts[patient.id]);
  const [calling, setCalling] = useState<VisitorCheck | null>(null);
  const [busy, setBusy] = useState(false);
  const mine = useMemo(() => checks.filter((v) => v.patientId === patient.id), [checks, patient.id]);

  const run = async (work: () => Promise<string>) => {
    if (busy) return;
    setBusy(true);
    try {
      showToast(await work());
    } catch (e) {
      showToast(errorMessage(e));
    }
    setBusy(false);
  };
  const resend = (v: VisitorCheck) => run(async () =>
    ((await emailContactAgain(patient.id, v.id)).check_email_sent_at ? t.resent : t.notSent));
  const answer = (known: boolean) => {
    const visitor = calling;
    setCalling(null);
    if (visitor) run(async () => { await recordCall(patient.id, visitor.id, known); return t.recorded; });
  };

  return (
    <View style={styles.list}>
      <FirstContactCard patientId={patient.id} />
      <SectionTitle>{t.people}</SectionTitle>
      <InfoNote text={t.id} />
      <SecondaryButton icon={Plus} label={t.add} onPress={() => router.push(`/visitor/check?patientId=${patient.id}`)} />
      {mine.length === 0 ? <EmptyState icon={UsersRound} title={t.empty} /> : mine.map((v) => {
        const text = detail(v);
        const open = v.status === 'waiting' || v.status === 'not_checked';
        return (
          <Card key={v.id} style={styles.card}>
            <AppText variant="heading">{v.name}</AppText>
            {v.relationship ? <AppText>{v.relationship}</AppText> : null}
            <StatusPill kind={pill[v.status]} label={t.status[v.status]} />
            {text ? <AppText tone="muted">{text}</AppText> : null}
            {v.status === 'refused' ? <AppText tone="critical">{t.stop}</AppText> : null}
            {open && contact ? (
              <>
                <SecondaryButton label={t.phone} a11yLabel={`${t.phone}, ${v.name}`} disabled={busy} onPress={() => setCalling(v)} />
                <TextButton label={t.resend} a11yLabel={`${t.resend}, ${v.name}`} onPress={() => resend(v)} />
              </>
            ) : null}
          </Card>
        );
      })}
      <BottomSheet
        visible={!!calling}
        title={calling && contact ? t.ask(contact.name, calling.name) : ''}
        onClose={() => setCalling(null)}
        footer={(
          <>
            <PrimaryButton label={t.yes} onPress={() => answer(true)} />
            <SecondaryButton label={t.no} onPress={() => answer(false)} />
          </>
        )}
      >
        {contact ? <AppText variant="heading">{contact.phone}</AppText> : null}
        <AppText>{t.askHelp}</AppText>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.md },
  card: { gap: space.sm },
});
