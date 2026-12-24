import { expect, it } from 'vitest';
import type { Proposal } from '@/data/types';
import { parseNote } from './parseNote';
import { mergeProposals } from './proposals';

let n = 0;
const id = () => `x${(n += 1)}`;
const accept = (p: Proposal): Proposal => ({ ...p, status: 'accepted', decidedBy: 'n1', decidedAt: 1 });

it('starts everything pending', () => {
  const out = mergeProposals([], parseNote('Likes tea. Is allergic to milk.', 'en-IN'), id);
  expect(out.every((p) => p.status === 'pending' && p.decidedBy === null)).toBe(true);
});

it('keeps decisions on unchanged sentences only', () => {
  const first = mergeProposals([], parseNote('Likes tea. Likes milk.', 'en-IN'), id).map(accept);
  const next = mergeProposals(first, parseNote('Likes tea. Likes warm milk.', 'en-IN'), id);
  expect(next.map((p) => p.status)).toEqual(['accepted', 'pending']);
});

it('keeps a category chosen by hand while the text is unchanged', () => {
  const [p] = mergeProposals([], parseNote('चाय', 'hi-IN'), id);
  const chosen = [accept({ ...p, category: 'preference', needsManualCategory: false })];
  expect(mergeProposals(chosen, parseNote('चाय', 'hi-IN'), id)[0]).toEqual(chosen[0]);
  expect(mergeProposals(chosen, parseNote('चाय है', 'hi-IN'), id)[0]).toMatchObject({ status: 'pending', needsManualCategory: true });
});
