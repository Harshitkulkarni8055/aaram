import { describe, expect, it } from 'vitest';
import { parseNote } from './parseNote';

const cases: [string, string[]][] = [
  ['Mr X is allergic to penicillin', ['allergy']],
  ['No known allergies.', ['allergy']],
  ['Given 500mg at 9 pm.', ['medication']],
  ['Given 2.5 mg at night.', ['medication']],
  ['Refuses the evening tablet.', ['medication']],
  ['Dislikes loud television.', ['avoid']],
  ['Doesn’t like cold water.', ['avoid']],
  ["Doesn't like cold water.", ['avoid']],
  ['Won’t sit near the window.', ['avoid']],
  ['Likes tea but dislikes coffee.', ['avoid']],
  ['Likes old film songs.', ['preference']],
  ['Had a fall near the bathroom.', ['care_need']],
  ['Watched the waterfall programme.', ['other']],
  ['Rain is likely today.', ['other']],
  ['Dr. Rao visited.', ['other']],
  ['Slept well. Wants the fan off!\nNeeds help standing', ['other', 'preference', 'care_need']],
  ['', []],
  ['   ', []],
];

describe('parseNote', () => {
  it.each(cases)('%j', (text, expected) => {
    const out = parseNote(text, 'en-IN');
    expect(out.map((p) => p.category)).toEqual(expected);
    for (const p of out) expect(text).toContain(p.text);
  });

  it('keeps a Hindi note whole and asks for a category', () => {
    const text = 'उन्हें चाय पसंद है। रात में दर्द था।';
    expect(parseNote(text, 'hi-IN')).toEqual([{ category: 'other', text, needsManualCategory: true }]);
  });
});
