import type { Draft, Language, Proposal } from '@/data/types';
import { useAppStore } from '@/store/useAppStore';
import { AI_TIMEOUT_MS, api, setToken } from './client';
import { toAppData, toNote } from './map';
import type { ApiAnswer, ApiAssignment, ApiContact, ApiFact, ApiHandover, ApiNote, ApiPatient, ApiUser, ApiVisitor, PatientRecord } from './types';

let user: ApiUser | null = null;
let language: Language = 'en-IN';
let latest = 0;

const PAGE = 100;

async function listAll<K extends string, T>(path: string, key: K): Promise<T[]> {
  const all: T[] = [];
  for (;;) {
    const join = path.includes('?') ? '&' : '?';
    const page = (await api<Record<K, T[]>>('GET', `${path}${join}limit=${PAGE}&offset=${all.length}`))[key];
    all.push(...page);
    if (page.length < PAGE) return all;
  }
}

async function readPatient(patient: ApiPatient): Promise<PatientRecord> {
  const path = `/patients/${patient.id}`;
  const facts = (status: string) => listAll<'card_fields', ApiFact>(`${path}/card-fields?status=${status}`, 'card_fields');
  const [notes, confirmed, pending, rejected, handovers, { assignments }, visitors, { contact }] = await Promise.all([
    listAll<'observations', ApiNote>(`${path}/observations`, 'observations'),
    facts('confirmed'), facts('pending'), facts('rejected'),
    listAll<'handovers', ApiHandover>(`${path}/handovers`, 'handovers'),
    api<{ assignments: ApiAssignment[] }>('GET', `${path}/assignments`),
    listAll<'visitors', ApiVisitor>(`${path}/visitors`, 'visitors'),
    api<{ contact: ApiContact | null }>('GET', `${path}/contact`),
  ]);
  return { patient, notes, facts: [...confirmed, ...pending, ...rejected], handovers, assignments, visitors, contact };
}

// Loads everything this nurse may see into the store. An older answer never replaces a newer one.
export async function refresh(): Promise<void> {
  const me = user;
  if (!me) return;
  const mine = (latest += 1);
  const patients = await listAll<'patients', ApiPatient>('/patients', 'patients');
  const records = await Promise.all(patients.map(readPatient));
  if (mine !== latest || user !== me) return;
  useAppStore.setState({ ...toAppData(me, language, records, Date.now()), offline: false });
}

const refreshSoon = () => { refresh().catch(() => {}); };

export async function signIn(email: string, password: string, spoken: Language): Promise<string> {
  setToken(null);
  const result = await api<{ token: string; user: ApiUser }>('POST', '/auth/login', { email, password });
  setToken(result.token);
  user = result.user;
  language = spoken;
  useAppStore.setState({ currentNurseId: user.id, draft: null, requests: [], visitors: [], audit: [] });
  await refresh();
  return result.token;
}

export function signOut() {
  if (user) api('POST', '/auth/logout').catch(() => {}); // signs out on this phone even without a connection
  user = null;
  setToken(null);
  useAppStore.setState({ patients: [], notes: [], handovers: [], contacts: {}, checks: [], draft: null });
}

// The caller clears the draft, once its own screen no longer needs it.
// `id` and `at` stay the same when the same note is sent again, so it is saved once.
export async function sendNote(draft: Draft, id: string, observedAt: string): Promise<string> {
  const { observation } = await api<{ observation: ApiNote }>('POST', `/patients/${draft.patientId}/observations`, {
    capture_type: draft.source === 'voice' ? 'voice' : 'text', raw_transcript: draft.text,
    language: draft.language.slice(0, 2), client_note_id: id, observed_at: observedAt,
  });
  useAppStore.setState((s) => ({ notes: [toNote(observation, []), ...s.notes.filter((n) => n.id !== observation.id)] }));
  refreshSoon();
  return observation.id;
}

// Speech to text. Neither the recording nor the text is saved: the nurse checks the text first.
export const transcribe = async (patientId: string, recording: Uint8Array<ArrayBuffer>, spoken: Language) =>
  (await api<{ transcription: { text: string } }>(
    'POST', `/patients/${patientId}/transcriptions?language=${spoken.slice(0, 2)}`, recording, AI_TIMEOUT_MS,
  )).transcription.text;

export async function decideFact(patientId: string, fact: Proposal, accept: boolean): Promise<void> {
  try {
    await api('POST', `/patients/${patientId}/card-fields/${fact.id}/${accept ? 'confirm' : 'reject'}`,
      accept && fact.conflict ? { supersedes: fact.conflict.id } : {});
  } finally {
    await refresh().catch(() => {}); // on an error too: a colleague may have decided first
  }
}

export const askQuestion = async (patientId: string, question: string) =>
  (await api<{ answer: ApiAnswer }>('POST', `/patients/${patientId}/questions`, { question }, AI_TIMEOUT_MS)).answer;

export type HandoverRequest = { generation_id: string; period_start: string; period_end: string; incoming_nurse_id?: string };

// null: nothing was recorded in the period.
export const writeHandover = async (patientId: string, request: HandoverRequest) =>
  (await api<{ handover: ApiHandover | null }>('POST', `/patients/${patientId}/handovers/generate`, request, AI_TIMEOUT_MS)).handover;

export async function lastDraft(patientId: string): Promise<ApiHandover | null> {
  const all = await listAll<'handovers', ApiHandover>(`/patients/${patientId}/handovers`, 'handovers');
  const newest = all.find((h) => h.outgoing_nurse_id === user?.id);
  return newest?.status === 'draft' ? newest : null;
}

export async function advanceHandover(patientId: string, id: string, step: 'confirm' | 'acknowledge'): Promise<void> {
  try {
    await api('POST', `/patients/${patientId}/handovers/${id}/${step}`);
  } finally {
    await refresh().catch(() => {});
  }
}

// After each of these, reload even on an error: the server may have saved it before the connection was lost.
async function changeVisitor(path: string, body?: object): Promise<ApiVisitor> {
  try {
    return (await api<{ visitor: ApiVisitor }>('POST', path, body)).visitor;
  } finally {
    await refresh().catch(() => {});
  }
}
export const addVisitorToCheck = (patientId: string, name: string, relationship: string) =>
  changeVisitor(`/patients/${patientId}/visitors`, { full_name: name, relationship });
export const emailContactAgain = (patientId: string, id: string) =>
  changeVisitor(`/patients/${patientId}/visitors/${id}/check-email`);
export const recordCall = (patientId: string, id: string, known: boolean, contactUpdatedAt: string) =>
  changeVisitor(`/patients/${patientId}/visitors/${id}/check-phone`, { known, contact_updated_at: contactUpdatedAt });
