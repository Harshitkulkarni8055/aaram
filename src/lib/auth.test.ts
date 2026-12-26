import { beforeEach, describe, expect, it } from 'vitest';
import { DEMO_PASSWORD } from '@/data/mock';
import { useAppStore } from '@/store/useAppStore';
import { useSession } from '@/store/useSession';
import type { SignUpForm } from './auth';
import { createToken, readToken, SHIFT_SECONDS } from './token';

const home = { orgName: 'Aaram Care Home', orgCode: 'AARAM-2026', language: 'en-IN' as const };
const asha = { ...home, email: 'asha@example.com', password: DEMO_PASSWORD };
const newcomer: SignUpForm = { ...home, email: 'Ravi@Example.com ', password: 'long-enough', name: ' Ravi  Kumar ', role: 'caretaker', confidential: true };
const session = () => useSession.getState();
const app = () => useAppStore.getState();

beforeEach(() => {
  useSession.setState(useSession.getInitialState(), true);
  useAppStore.setState(useAppStore.getInitialState(), true);
});

describe('token', () => {
  const now = Date.UTC(2026, 11, 26);
  it('carries the person and the home for one shift', () => {
    const token = createToken('n1', 'org1', now);
    expect(token.split('.')).toHaveLength(3);
    expect(readToken(token, now)).toMatchObject({ sub: 'n1', org: 'org1' });
    expect(readToken(token, now + SHIFT_SECONDS * 1000)).toBeNull();
  });
  it.each([null, '', 'x', 'a.b.c', 'a.bnVsbA.'])('refuses %j', (token) => expect(readToken(token, now)).toBeNull());
});

describe('signing in', () => {
  it('opens the home and puts the preferred language first', () => {
    expect(session().signIn({ ...asha, orgName: ' aaram care  home', orgCode: 'aaram-2026', language: 'te-IN' })).toBeNull();
    expect(readToken(session().token)).toMatchObject({ sub: 'n1', org: 'org1' });
    expect(app().nurses.find((n) => n.id === 'n1')?.languages).toEqual(['te-IN', 'en-IN', 'hi-IN']);
  });
  it.each([
    ['a wrong ID', { orgCode: 'SHANTI-2026' }, { orgCode: 'organization' }],
    ['another home', { orgName: 'Shanti Nivas', orgCode: 'SHANTI-2026' }, { password: 'credentials' }],
    ['a wrong password', { password: 'nope' }, { password: 'credentials' }],
    ['no language', { language: null }, { language: 'missing' }],
  ])('refuses %s', (_, patch, errors) => {
    expect(session().signIn({ ...asha, ...patch })).toEqual(errors);
    expect(session().token).toBeNull();
  });
  it('shows one home only, and keeps the other as it was', () => {
    session().signIn(asha);
    app().setRoom('p1', 'Room 4');
    session().signOut();
    session().signIn({ ...asha, email: 'farah@example.com', orgName: 'Shanti Nivas', orgCode: 'SHANTI-2026' });
    expect(app().patients.map((p) => p.id)).toEqual(['p7']);
    expect([...app().notes, ...app().audit, ...app().handovers].every((x) => x.patientId === 'p7')).toBe(true);
    session().signOut();
    session().signIn(asha);
    expect(app().patients.find((p) => p.id === 'p1')?.room).toBe('Room 4');
    expect(app().patients.some((p) => p.id === 'p7')).toBe(false);
  });
});

describe('signing up', () => {
  it('adds the person to the home without patients, and lets them sign in again', () => {
    expect(session().signUp(newcomer)).toBeNull();
    const me = app().nurses.find((n) => n.id === app().currentNurseId);
    expect(me).toMatchObject({ name: 'Ravi Kumar', role: 'caretaker', assignedPatientIds: [] });
    app().resetData();
    expect(app().nurses.some((n) => n.id === me?.id)).toBe(true);
    session().signOut();
    expect(session().signIn({ ...home, email: 'ravi@example.com', password: 'long-enough' })).toBeNull();
    expect(app().currentNurseId).toBe(me?.id);
  });
  it.each([
    [{ orgCode: 'WRONG' }, { orgCode: 'organization' }],
    [{ email: 'asha@example.com' }, { email: 'taken' }],
    [{ email: 'ravi' }, { email: 'email' }],
    [{ password: 'short' }, { password: 'password' }],
    [{ confidential: false, role: null, name: ' ' }, { confidential: 'missing', role: 'missing', name: 'missing' }],
  ])('refuses %j', (patch, errors) => {
    expect(session().signUp({ ...newcomer, ...patch } as SignUpForm)).toEqual(errors);
    expect(session().token).toBeNull();
  });
});

describe('rejecting a handover', () => {
  const assigned = (id: string) => app().nurses.find((n) => n.id === id)?.assignedPatientIds;
  it('gives the patient back to the sender as a handover they must acknowledge', () => {
    session().signIn(asha);
    expect(app().rejectHandover('h-p1-2')).toBe(true);
    expect(assigned('n1')).toEqual(['p2']);
    expect(assigned('n3')).toContain('p1');
    expect(app().handovers.find((h) => h.id === 'h-p1-2')).toMatchObject({ rejectedBy: 'n1', acknowledgedAt: null });
    const back = app().handovers[app().handovers.length - 1];
    expect(back).toMatchObject({ patientId: 'p1', fromId: 'n1', returned: true, rejectedAt: null });
    expect(app().audit[app().audit.length - 1]).toMatchObject({ action: 'reject', entity: 'handover' });

    app().switchNurse('n3');
    expect(app().rejectHandover(back.id)).toBe(false); // it cannot bounce between two nurses
    app().acknowledgeHandover(back.id);
    expect(app().handovers.find((h) => h.id === back.id)?.acknowledgedBy).toBe('n3');
  });
  it('is only for the nurse who received it, and not after it was acknowledged', () => {
    app().switchNurse('n2');
    expect(app().rejectHandover('h-p1-2')).toBe(false);
    app().switchNurse('n1');
    app().acknowledgeHandover('h-p1-2');
    expect(app().rejectHandover('h-p1-2')).toBe(false);
  });
  it('cannot be undone by the sender once it was rejected', () => {
    app().switchNurse('n2');
    const [id] = app().handOver(['p3'], 'n3', '');
    app().switchNurse('n3');
    app().rejectHandover(id);
    app().switchNurse('n2');
    const before = app().handovers.length;
    app().undoHandOver([id]);
    expect(app().handovers).toHaveLength(before);
  });
});
