import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SERVER } from '@/api/client';
import { LanguageChips } from '@/components/note/LanguageChips';
import { AppText, Card, Field, FieldError, SectionTitle, TextButton } from '@/components/ui';
import { copy } from '@/constants/copy';
import type { AuthErrors, AuthField, SignInForm } from '@/lib/auth';
import { space } from '@/theme';

const t = copy.auth;

export function errorText(errors: AuthErrors, field: AuthField): string | undefined {
  const error = errors[field];
  if (!error) return undefined;
  return error === 'missing' ? t.missing[field] : t.errors[error];
}

type Props = { form: SignInForm; errors: AuthErrors; onChange: (patch: Partial<SignInForm>) => void; joining?: boolean };

// The part both screens ask for: the account, the care home and the preferred language.
export function AuthFields({ form, errors, onChange, joining = false }: Props) {
  const [visible, setVisible] = useState(false);
  const languageError = errorText(errors, 'language');
  return (
    <>
      <Card style={styles.card}>
        <SectionTitle>{t.account}</SectionTitle>
        <Field
          label={t.email}
          value={form.email}
          onChangeText={(email) => onChange({ email })}
          error={errorText(errors, 'email')}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="username"
          maxLength={120}
        />
        <Field
          label={t.password}
          value={form.password}
          onChangeText={(password) => onChange({ password })}
          error={errorText(errors, 'password')}
          help={joining ? t.passwordHelp : undefined}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoComplete={joining ? 'new-password' : 'current-password'}
          textContentType={joining ? 'newPassword' : 'password'}
          maxLength={120}
          end={<TextButton label={visible ? t.hide : t.show} a11yLabel={visible ? t.hidePassword : t.showPassword} onPress={() => setVisible(!visible)} />}
        />
      </Card>
      {SERVER ? null : (
      <Card style={styles.card}>
        <View style={styles.gap}>
          <SectionTitle>{t.home}</SectionTitle>
          <AppText tone="muted">{t.orgHelp}</AppText>
        </View>
        <Field
          label={t.orgName}
          value={form.orgName}
          onChangeText={(orgName) => onChange({ orgName })}
          error={errorText(errors, 'orgName')}
          autoCapitalize="words"
          autoComplete="organization"
          textContentType="organizationName"
          maxLength={80}
        />
        <Field
          label={t.orgCode}
          value={form.orgCode}
          onChangeText={(orgCode) => onChange({ orgCode })}
          error={errorText(errors, 'orgCode')}
          autoCapitalize="characters"
          autoComplete="off"
          maxLength={40}
        />
      </Card>
      )}
      <Card style={styles.card}>
        <View style={styles.gap}>
          <SectionTitle>{t.language}</SectionTitle>
          <AppText tone="muted">{t.languageHelp}</AppText>
        </View>
        <LanguageChips start label={t.language} value={form.language} onChange={(language) => onChange({ language })} />
        {languageError ? <FieldError text={languageError} /> : null}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({ card: { gap: space.lg }, gap: { gap: space.xs } });
