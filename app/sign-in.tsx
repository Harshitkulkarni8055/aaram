import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { SERVER } from '@/api/client';
import { AuthFields } from '@/components/auth/AuthFields';
import { useAuthForm } from '@/components/auth/useAuthForm';
import { BrandHeader, FieldError, FormFooter, PrimaryButton, Screen, TextButton, underHeader } from '@/components/ui';
import { APP_NAME } from '@/config';
import { copy } from '@/constants/copy';
import { DEMO_PASSWORD, demoAccounts, organizations } from '@/data/mock';
import type { SignInForm } from '@/lib/auth';
import { useSession } from '@/store/useSession';
import { space } from '@/theme';

const t = copy.auth;
const blank: SignInForm = { email: '', password: '', orgName: '', orgCode: '', language: null };

export default function SignIn() {
  const router = useRouter();
  const { form, errors, busy, change, send, failed } = useAuthForm(blank, useSession.getState().signIn);
  const fillDemo = () => change(SERVER ? { email: 'anjali@aaram.test', password: 'AaramDemo@123', language: form.language ?? 'en-IN' } : {
    email: demoAccounts[0].email, password: DEMO_PASSWORD, orgName: organizations[0].name, orgCode: organizations[0].code,
    language: form.language ?? 'en-IN',
  });

  return (
    <Screen form header={<BrandHeader big eyebrow={APP_NAME} title={t.signIn} subtitle={SERVER ? t.signInHelpServer : t.signInHelp} />}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <AuthFields form={form} errors={errors} onChange={change} />
        <TextButton label={t.demo} onPress={fillDemo} />
      </ScrollView>
      <FormFooter hideWhileTyping>
        {failed ? <FieldError text={t.fixErrors} /> : null}
        <PrimaryButton label={busy ? t.busy : t.signIn} disabled={busy} onPress={send} />
        {SERVER ? null : <TextButton label={t.toSignUp} onPress={() => router.push('/sign-up')} />}
      </FormFooter>
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { padding: space.lg, paddingTop: underHeader, gap: space.lg } });
