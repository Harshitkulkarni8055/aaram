import { expect, it } from 'vitest';
import type { Draft } from '@/data/types';
import { typedDraftFor } from './draft';

const draft = (patientId: string, source: Draft['source']): Draft =>
  ({ patientId, source, language: 'en-IN', text: 'Took one tablet.', isSampleTranscript: false, proposals: [] });

it('gives Type only a typed draft for the same patient', () => {
  const own = draft('p1', 'typed');
  expect(typedDraftFor(own, 'p1')).toBe(own);
  expect(typedDraftFor(draft('p2', 'typed'), 'p1')).toBeNull();
  expect(typedDraftFor(draft('p2', 'voice'), 'p1')).toBeNull();
  expect(typedDraftFor(draft('p1', 'voice'), 'p1')).toBeNull();
  expect(typedDraftFor(null, 'p1')).toBeNull();
});
