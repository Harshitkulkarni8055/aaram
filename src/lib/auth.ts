import type { Language, Organization, Role } from '@/data/types';

export type Account = { nurseId: string; orgId: string; email: string; password: string };
export type SignInForm = { email: string; password: string; orgName: string; orgCode: string; language: Language | null };
export type SignUpForm = SignInForm & { name: string; role: Role | null; confidential: boolean };

export type AuthField = keyof SignUpForm;
export type AuthError = 'missing' | 'email' | 'password' | 'organization' | 'credentials' | 'taken' | 'account' | 'server';
export type AuthErrors = Partial<Record<AuthField, AuthError>>;

export const PASSWORD_MIN = 8;

const tidy = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();
export const cleanEmail = (email: string) => email.trim().toLowerCase();

// Both have to match the same home. Capitals and extra spaces do not matter.
export const findOrganization = (organizations: Organization[], name: string, code: string) =>
  organizations.find((o) => tidy(o.name) === tidy(name) && tidy(o.code) === tidy(code));

export function checkSignIn(form: SignInForm): AuthErrors {
  const errors: AuthErrors = {};
  if (!cleanEmail(form.email)) errors.email = 'missing';
  if (!form.password) errors.password = 'missing';
  if (!form.orgName.trim()) errors.orgName = 'missing';
  if (!form.orgCode.trim()) errors.orgCode = 'missing';
  if (!form.language) errors.language = 'missing';
  return errors;
}

export function checkSignUp(form: SignUpForm): AuthErrors {
  const errors = checkSignIn(form);
  if (!form.name.trim()) errors.name = 'missing';
  if (!form.role) errors.role = 'missing';
  if (!form.confidential) errors.confidential = 'missing';
  if (!errors.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail(form.email))) errors.email = 'email';
  if (!errors.password && form.password.length < PASSWORD_MIN) errors.password = 'password';
  return errors;
}
