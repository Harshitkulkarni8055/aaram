import type { Proposal } from '@/data/types';
import type { ParsedProposal } from './parseNote';

// Keep a decision only when the sentence and its category are unchanged.
// A category the nurse chose by hand is kept while its text is unchanged.
export function mergeProposals(previous: Proposal[], parsed: ParsedProposal[], makeId: () => string): Proposal[] {
  const pool = [...previous];
  return parsed.map((next) => {
    const at = pool.findIndex(
      (p) => p.text === next.text && (next.needsManualCategory || p.category === next.category),
    );
    if (at >= 0) return pool.splice(at, 1)[0];
    return { id: makeId(), ...next, status: 'pending', decidedBy: null, decidedAt: null };
  });
}
