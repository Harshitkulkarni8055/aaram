import { describe, expect, it } from 'vitest';
import { buildSeed } from '@/data/mock';
import { attentionItems, todoCount } from './facts';
import { changesSince, holderOf, moveAssignment, sinceForPatient } from './handover';
import { buildLog, type LogFilter } from './logFilter';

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
  const ids = (filter: LogFilter, query = '') => buildLog(data, filter, query).map((i) => i.id);
  it('shows every note in the home, and marks whose patient it is', () => {
    expect(ids('notes')).toHaveLength(seed.notes.length);
    expect(buildLog(data, 'notes', '').filter((i) => i.mine)).toHaveLength(6);
    expect(ids('notes', 'penicillin')).toEqual(['s8']);
    expect(ids('notes', 'Venkat')).toEqual(['s7', 's8']);
  });
  it('merges notes and activity into one timeline, newest first', () => {
    const all = buildLog(data, 'all', '');
    expect(all).toHaveLength(ids('notes').length + ids('activity').length);
    expect(all.every((item, i) => i === 0 || all[i - 1].at >= item.at)).toBe(true);
    expect(all[0]).toMatchObject({ kind: 'activity', entry: { action: 'create', entity: 'handover' } });
  });
  it('joins flags confirmed together and leaves out syncing and writing', () => {
    const activity = buildLog(data, 'activity', '');
    const about = activity.filter((i) => i.kind === 'activity' && i.entry.entityId.startsWith('s1-'));
    expect(about).toMatchObject([{ count: 2 }]);
    expect(activity.some((i) => i.kind === 'activity' && i.entry.entity === 'note')).toBe(false);
  });
  it('combines search with the filter', () => {
    expect(ids('review', 'RADIO')).toEqual(['s1']);
  });
});
