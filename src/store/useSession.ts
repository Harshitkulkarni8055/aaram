import { create } from 'zustand';
import { DEMO_PASSWORD, demoAccounts, organizations } from '@/data/mock';
import {
  type Account, type AuthErrors, checkSignIn, checkSignUp, cleanEmail, findOrganization, type SignInForm, type SignUpForm,
} from '@/lib/auth';
import { makeId } from '@/lib/id';
import { createToken, readToken } from '@/lib/token';
import { useAppStore } from './useAppStore';

// Boilerplate until there is a backend: `accounts` plays the server, and everything is lost on restart.
// To connect a real one, replace the bodies of signIn and signUp with requests and keep the token it returns.
type Session = {
  token: string | null;
  accounts: Account[];
  signIn: (form: SignInForm) => AuthErrors | null; // null when it worked
  signUp: (form: SignUpForm) => AuthErrors | null;
  signOut: () => void;
};

const failed = (errors: AuthErrors) => Object.keys(errors).length > 0;

export const useSession = create<Session>()((set, get) => ({
  token: null,
  accounts: demoAccounts.map((a) => ({ ...a, password: DEMO_PASSWORD })),

  signIn: (form) => {
    const errors = checkSignIn(form);
    if (failed(errors) || !form.language) return errors;
    const org = findOrganization(organizations, form.orgName, form.orgCode);
    if (!org) return { orgCode: 'organization' };
    // An account from another home gets the same answer as a wrong password.
    const account = get().accounts.find((a) =>
      a.orgId === org.id && a.email === cleanEmail(form.email) && a.password === form.password);
    if (!account) return { password: 'credentials' };
    useAppStore.getState().openHome(org.id, account.nurseId, form.language);
    set({ token: createToken(account.nurseId, org.id) });
    return null;
  },

  signUp: (form) => {
    const errors = checkSignUp(form);
    if (failed(errors) || !form.language || !form.role) return errors;
    const org = findOrganization(organizations, form.orgName, form.orgCode);
    if (!org) return { orgCode: 'organization' };
    const email = cleanEmail(form.email);
    if (get().accounts.some((a) => a.email === email)) return { email: 'taken' };
    const nurseId = makeId('n');
    useAppStore.getState().openHome(org.id, nurseId, form.language, {
      id: nurseId, name: form.name.trim().replace(/\s+/g, ' '), role: form.role, languages: [form.language], assignedPatientIds: [],
    });
    set((s) => ({
      accounts: [...s.accounts, { nurseId, orgId: org.id, email, password: form.password }],
      token: createToken(nurseId, org.id),
    }));
    return null;
  },

  signOut: () => {
    useAppStore.getState().clearDraft();
    set({ token: null });
  },
}));

export const useSignedIn = () => useSession((s) => readToken(s.token) !== null);

export const organizationById = (id: string) => organizations.find((o) => o.id === id) ?? organizations[0];
export const useOrganization = () => organizationById(useAppStore((s) => s.orgId));
