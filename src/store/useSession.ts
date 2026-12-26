import { create } from 'zustand';
import { ApiError, errorMessage, SERVER, setSignedOutHandler } from '@/api/client';
import * as server from '@/api/server';
import { DEMO_PASSWORD, demoAccounts, organizations } from '@/data/mock';
import {
  type Account, type AuthErrors, checkSignIn, checkSignUp, cleanEmail, findOrganization, type SignInForm, type SignUpForm,
} from '@/lib/auth';
import { makeId } from '@/lib/id';
import { createToken, readToken } from '@/lib/token';
import { useAppStore } from './useAppStore';
import { showToast } from './useToast';

// Boilerplate until there is a backend: `accounts` plays the server, and everything is lost on restart.
// To connect a real one, replace the bodies of signIn and signUp with requests and keep the token it returns.
type Session = {
  token: string | null;
  accounts: Account[];
  signIn: (form: SignInForm) => AuthErrors | null | Promise<AuthErrors | null>; // null when it worked
  signUp: (form: SignUpForm) => AuthErrors | null;
  signOut: () => void;
};

const failed = (errors: AuthErrors) => Object.keys(errors).length > 0;

export const useSession = create<Session>()((set, get) => ({
  token: null,
  accounts: demoAccounts.map((a) => ({ ...a, password: DEMO_PASSWORD })),

  signIn: (form) => {
    // The server knows which patients a person may see, so it does not ask for the home.
    const errors = checkSignIn(SERVER ? { ...form, orgName: '-', orgCode: '-' } : form);
    if (failed(errors) || !form.language) return errors;
    if (SERVER) {
      return server.signIn(cleanEmail(form.email), form.password, form.language).then(
        (token) => { set({ token }); return null; },
        (error: unknown): AuthErrors => {
          if (error instanceof ApiError && error.status === 401) return { password: 'account' };
          server.signOut();
          showToast(errorMessage(error));
          return { email: 'server' };
        },
      );
    }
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
    if (SERVER) server.signOut();
    useAppStore.getState().clearDraft();
    set({ token: null });
  },
}));

// The server checks its own token, and says so when it has run out.
export const isSignedIn = (token: string | null) => (SERVER ? token !== null : readToken(token) !== null);
export const useSignedIn = () => useSession((s) => isSignedIn(s.token));

setSignedOutHandler(() => useSession.getState().signOut());

export const organizationById = (id: string) => organizations.find((o) => o.id === id) ?? organizations[0];
export const useOrganization = () => organizationById(useAppStore((s) => s.orgId));
