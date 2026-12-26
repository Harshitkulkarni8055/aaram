import { Redirect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { ApiError, errorMessage, SERVER } from '@/api/client';
import { addVisitorToCheck } from '@/api/server';
import { AppText, Field, FormFooter, InfoNote, NotFound, PrimaryButton, Screen, ScreenHeader, underHeader } from '@/components/ui';
import { copy } from '@/constants/copy';
import type { Patient } from '@/data/types';
import { withRoom } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { useLeave } from '@/lib/useLeave';
import { useAssignedPatients } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { showToast } from '@/store/useToast';
import { space } from '@/theme';

const t = copy.contact;

export default function CheckVisitorRoute() {
  const { patientId } = useLocalSearchParams<{ patientId?: string }>();
  const patient = useAssignedPatients().find((p) => p.id === patientId);
  if (!SERVER) return <Redirect href="/" />;
  return patient ? <CheckVisitor patient={patient} /> : <NotFound />;
}

// A new visitor, with the server: a name for the patient's first contact to recognise.
function CheckVisitor({ patient }: { patient: Patient }) {
  const router = useRouter();
  const navigation = useNavigation();
  const leave = useLeave(`/patient/${patient.id}?tab=people`);
  const contact = useAppStore((s) => s.contacts[patient.id]);
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [busy, setBusy] = useState(false);

  const saving = useRef(false);
  const close = () => {
    if (!navigation.isFocused()) return; // the nurse has already left, so going back would close another screen
    if (router.canGoBack()) router.back();
    else router.replace(`/patient/${patient.id}?tab=people`);
  };

  const save = async () => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      const visitor = await addVisitorToCheck(patient.id, name.trim(), relationship.trim());
      haptics.success();
      showToast(visitor.check_status === 'not_checked' ? t.saved : visitor.check_email_sent_at ? t.sent : t.notSent);
      close();
    } catch (e) {
      if (e instanceof ApiError && e.status === 0) { // saving again could add them twice
        showToast(t.maybeSaved);
        close();
        return;
      }
      showToast(errorMessage(e));
      saving.current = false;
      setBusy(false);
    }
  };

  return (
    <Screen form header={<ScreenHeader title={t.formTitle} subtitle={withRoom(patient)} icon="close" onBack={leave} />}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <AppText>{t.formHelp}</AppText>
        <Field label={copy.visitor.name} value={name} onChangeText={setName} editable={!busy} maxLength={200} autoCapitalize="words" />
        <Field label={copy.visitor.relationship} value={relationship} onChangeText={setRelationship} editable={!busy} maxLength={100} />
        <InfoNote text={contact ? t.willAsk(contact.name) : t.none} />
      </ScrollView>
      <FormFooter>
        <PrimaryButton label={busy ? t.saving : contact ? t.save : t.saveOnly} disabled={busy || !name.trim() || !relationship.trim()} onPress={save} />
      </FormFooter>
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { padding: space.lg, paddingTop: underHeader, gap: space.xl } });
