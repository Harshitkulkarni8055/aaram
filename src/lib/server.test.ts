import { afterEach, describe, expect, it, vi } from 'vitest';
import { ageOn, languageOf, toAppData, toCategory } from '@/api/map';
import type { ApiFact, ApiHandover, ApiNote, PatientRecord } from '@/api/types';
import { makeUuid } from '@/lib/id';

const me = { id: 'me', full_name: 'Anjali Rao', email: '', role: 'nurse' as const };
const note: ApiNote = {
  id: 'o1', patient_id: 'p1', author_id: 'other', author_name: 'Rahul Kumar', capture_type: 'text', current_text: 'Insulin 10 units.',
  language: 'te', observed_at: '2026-01-05T10:00:00.000Z',
};
const fact = (patch: Partial<ApiFact>): ApiFact => ({
  id: 'f1', source_observation_id: 'o1', field_type: 'medical_flag', field_key: 'medication_insulin', field_value: '10 units', source_excerpt: 'Insulin 10 units',
  status: 'pending', confirmed_by: null, confirmed_by_name: null, confirmed_at: null, conflicting_field: null, ...patch,
});
const handover = (patch: Partial<ApiHandover>): ApiHandover => ({
  id: 'h1', patient_id: 'p1', outgoing_nurse_id: 'other', outgoing_nurse_name: 'Rahul Kumar', incoming_nurse_id: null, incoming_nurse_name: null,
  period_end: '2026-01-05T14:00:00.000Z', summary: '- Slept.', status: 'confirmed', acknowledged_at: null, created_at: '', items: [], ...patch,
});
const load = (patch: Partial<PatientRecord>) => toAppData(me, 'en-IN', [{
  patient: { id: 'p1', full_name: 'Lakshmi Devi', date_of_birth: '1948-05-12', room_number: '101', preferred_language: 'te' },
  notes: [note], facts: [], handovers: [], assignments: [], visitors: [], contact: null, ...patch,
}], Date.parse('2026-01-06T00:00:00Z'));

describe('server data', () => {
  it('puts a fact on its note, names the medicine and keeps the words behind it', () => {
    const [saved] = load({ facts: [fact({}), fact({ id: 'f2', source_observation_id: 'another' })] }).notes;
    expect(saved).toMatchObject({ language: 'te-IN', source: 'typed', timestamp: Date.parse('2026-01-05T10:00:00Z') });
    expect(saved.proposals).toMatchObject([{ id: 'f1', category: 'medication', text: 'Insulin: 10 units', status: 'pending', excerpt: 'Insulin 10 units' }]);
  });

  it('shows which confirmed fact a new one would replace', () => {
    const [saved] = load({ facts: [fact({
      field_type: 'preference', field_key: 'food_peanut', field_value: 'Likes peanuts',
      conflicting_field: { id: 'old', field_type: 'avoid', field_value: 'Peanut allergy' },
    })] }).notes;
    expect(saved.proposals[0].conflict).toEqual({ id: 'old', text: 'Peanut allergy', category: 'avoid' });
  });

  it('shows who to call first, and whether they know a visitor', () => {
    const { contacts, checks } = load({
      contact: { full_name: 'Suresh Devi', relationship: 'Son', email: 'suresh@example.com', phone: '+91 98765 43210', updated_at: '2026-01-05T10:00:00.000Z' },
      visitors: [{
        id: 'v1', patient_id: 'p1', full_name: 'Ravi Kumar', relationship: null, visited_at: '2026-01-05T10:00:00.000Z', check_status: 'waiting',
        check_method: null, check_contact_name: 'Suresh Devi', checked_by_name: null, checked_at: null, check_email_sent_at: null, check_expires_at: null,
      }],
    });
    expect(contacts.p1.phone).toBe('+91 98765 43210');
    expect(checks).toMatchObject([{ name: 'Ravi Kumar', relationship: '', status: 'waiting', emailSent: false }]);
    expect(load({}).contacts).toEqual({});
  });

  it('gives every kind of fact a group the patient page shows', () => {
    expect(toCategory('medical_flag', 'allergy_dust')).toBe('allergy');
    expect(toCategory('medical_flag', 'condition_diabetes')).toBe('care_need');
    expect(toCategory('family_contact', 'contact_son')).toBe('care_need');
    expect(toCategory('avoid', 'food_egg')).toBe('avoid');
  });

  it('asks a nurse to acknowledge only a handover meant for them', () => {
    const waiting = (patch: Partial<ApiHandover>) => load({ handovers: [handover(patch)] }).handovers.length;
    expect(waiting({})).toBe(1);
    expect(waiting({ incoming_nurse_id: 'me' })).toBe(1);
    expect(waiting({ incoming_nurse_id: 'third' })).toBe(0);
    expect(waiting({ outgoing_nurse_id: 'me' })).toBe(0);
    expect(waiting({ status: 'draft' })).toBe(0);
  });

  it('puts the signed-in nurse first and knows every author', () => {
    const { nurses } = load({ assignments: [{ nurse_id: 'me', nurse_name: 'Anjali Rao', ended_at: null }] });
    expect(nurses.map((n) => [n.id, n.name, n.assignedPatientIds])).toEqual([['me', 'Anjali Rao', ['p1']], ['other', 'Rahul Kumar', []]]);
  });

  it('works out ages, scripts and UUIDs', () => {
    expect(ageOn('1948-05-12', new Date(2026, 4, 11).getTime())).toBe(77);
    expect(ageOn('1948-05-12', new Date(2026, 4, 12).getTime())).toBe(78);
    expect(ageOn(null, 0)).toBeNull();
    expect([languageOf('పాలు'), languageOf('दूध'), languageOf('milk')]).toEqual(['te-IN', 'hi-IN', 'en-IN']);
    expect(makeUuid()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe('api', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.resetModules(); });

  it('sends the token, passes on the server’s message, and signs out when the token has run out', async () => {
    vi.stubEnv('EXPO_PUBLIC_API_URL', 'http://test');
    vi.resetModules();
    const { api, ApiError, setSignedOutHandler, setToken } = await import('@/api/client');
    const signedOut = vi.fn();
    setSignedOutHandler(signedOut);
    const answer = (status: number, body: object) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })));

    answer(401, { error: 'Invalid email or password' });
    await expect(api('POST', '/auth/login', {})).rejects.toMatchObject({ status: 401, message: 'Invalid email or password' });
    expect(signedOut).not.toHaveBeenCalled();

    setToken('abc');
    answer(200, { ok: true });
    expect(await api('GET', '/x')).toEqual({ ok: true });
    expect(fetch).toHaveBeenCalledWith('http://test/x', expect.objectContaining({ headers: { Authorization: 'Bearer abc' } }));
    answer(401, {});
    await expect(api('GET', '/x')).rejects.toBeInstanceOf(ApiError);
    expect(signedOut).toHaveBeenCalledTimes(1);

    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('no network'); }));
    await expect(api('GET', '/x')).rejects.toMatchObject({ status: 0 });
  });
});
