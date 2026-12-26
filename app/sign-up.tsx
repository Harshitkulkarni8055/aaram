import { ScrollView, StyleSheet, View } from 'react-native';
import { AuthFields, errorText } from '@/components/auth/AuthFields';
import { useAuthForm } from '@/components/auth/useAuthForm';
import {
  AppText, Card, CheckRow, ChoiceChips, Field, FieldError, FormFooter, PrimaryButton, Screen, ScreenHeader, SectionTitle, underHeader,
} from '@/components/ui';
import { copy, roleName } from '@/constants/copy';
import type { Role } from '@/data/types';
import type { SignUpForm } from '@/lib/auth';
import { haptics } from '@/lib/haptics';
import { useLeave } from '@/lib/useLeave';
import { useSession } from '@/store/useSession';
import { space } from '@/theme';

const t = copy.auth;
const roles = (['nurse', 'caretaker'] as const).map((value: Role) => ({ value, label: roleName[value] }));
const blank: SignUpForm = {
  name: '', role: null, email: '', password: '', orgName: '', orgCode: '', language: null, confidential: false,
};

export default function SignUp() {
  const leave = useLeave('/sign-in');
  const { form, errors, change, send, failed } = useAuthForm(blank, useSession.getState().signUp);
  const roleError = errorText(errors, 'role');
  const agreeError = errorText(errors, 'confidential');

  return (
    <Screen form header={<ScreenHeader title={t.signUp} subtitle={t.signUpHelp} onBack={leave} />}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <Card style={styles.card}>
          <SectionTitle>{t.about}</SectionTitle>
          <Field
            label={t.name}
            value={form.name}
            onChangeText={(name) => change({ name })}
            error={errorText(errors, 'name')}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            maxLength={60}
          />
          <View style={styles.gap}>
            <AppText variant="bodyStrong">{t.role}</AppText>
            <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel={t.role}>
              <ChoiceChips options={roles} value={form.role} onChange={(role) => change({ role })} />
            </View>
            {roleError ? <FieldError text={roleError} /> : null}
          </View>
        </Card>
        <AuthFields joining form={form} errors={errors} onChange={change} />
        <Card style={styles.gap}>
          <CheckRow
            on={form.confidential}
            label={copy.confidential.agree}
            onPress={() => { haptics.select(); change({ confidential: !form.confidential }); }}
          />
          {agreeError ? <FieldError text={agreeError} /> : null}
        </Card>
      </ScrollView>
      <FormFooter hideWhileTyping>
        {failed ? <FieldError text={t.fixErrors} /> : null}
        <PrimaryButton label={t.signUp} onPress={send} />
      </FormFooter>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.lg, paddingTop: underHeader, gap: space.lg },
  card: { gap: space.lg },
  gap: { gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
