import { describe, expect, it } from 'vitest';
import { buildSeed } from '@/data/mock';
import { attentionItems, todoCount } from './facts';
import { changesSince, holderOf, moveAssignment, sinceForPatient } from './handover';
import { buildLog } from './logFilter';

const now = new Date(2026, 11, 24, 21, 40).getTime();
const seed = buildSeed(now);
const mine = seed.patients.filter((p) => ['p1', 'p2'].includes(p.id));

describe('seed data', () => {
  it('shows Kamala’s handover, then Raghunath’s medication, then Kamala’s “Other” note', () => {
    const items = attentionItems(mine, seed.notes, seed.handovers);
    expect(items.map((i) => [i.kind, i.patient.id])).toEqual([['handover', 'p1'], ['flag', 'p2'], ['flag', 'p1']]);
    expect(todoCount(seed.notes, seed.handovers, 'p1')).toBe(2);
  });

  it('lists s1 and s2 since the last acknowledged handover', () => {
    const since = sinceForPatient(seed.handovers, 'p1');
    expect(changesSince(seed.notes, 'p1', since).map((c) => c.note.id)).toEqual(['s1', 's2']);
  });

  it('shows nothing new once the open handover is acknowledged', () => {
    const done = seed.handovers.map((h) => ({ ...h, acknowledgedAt: h.acknowledgedAt ?? now }));
    expect(changesSince(seed.notes, 'p1', sinceForPatient(done, 'p1'))).toEqual([]);
  });

  it('shows everything when no handover was acknowledged', () => {
    expect(sinceForPatient([], 'p1')).toBe(0);
  });
});

describe('handing over', () => {
  it('moves the patient to one nurse and ends the old access', () => {
    const next = moveAssignment(seed.nurses, ['p1'], 'n3');
    expect(holderOf(next, 'p1')?.id).toBe('n3');
    expect(next.find((n) => n.id === 'n1')?.assignedPatientIds).toEqual(['p2']);
    expect(next.filter((n) => n.assignedPatientIds.includes('p1'))).toHaveLength(1);
  });

  it('puts a request between handovers and flags', () => {
    const items = attentionItems(mine, seed.notes, seed.handovers, [{ id: 'r1', patientId: 'p2', byId: 'n3', at: now }]);
    expect(items.map((i) => i.kind)).toEqual(['handover', 'request', 'flag', 'flag']);
  });
});

describe('buildLog', () => {
  const data = { ...seed, assignedIds: ['p1', 'p2'] };
  it('masks unassigned patients', () => {
    expect(buildLog(data, 'all', '').filter((i) => i.restricted)).toHaveLength(8);
    expect(buildLog(data, 'mine', '')).toHaveLength(6);
  });
  it('does not reveal hidden text or names through search', () => {
    expect(buildLog(data, 'all', 'penicillin')).toEqual([]);
    expect(buildLog(data, 'all', 'Venkat')).toEqual([]);
    const roomed = { ...data, patients: data.patients.map((p) => (p.id === 'p3' ? { ...p, room: 'Room 12' } : p)) };
    expect(buildLog(roomed, 'all', 'room 12')).toHaveLength(2);
  });
  it('combines search with the filter', () => {
    expect(buildLog(data, 'review', 'RADIO').map((i) => i.note.id)).toEqual(['s1']);
  });
});
