import { describe, expect, it } from 'vitest';
import { copy } from '@/constants/copy';
import { promptIn } from './prompt';

const meera = { name: 'Meera', relationship: 'Daughter', purpose: 'share a meal' };

describe('the sentence the patient hears', () => {
  it('is said in the chosen language', () => {
    expect(promptIn('en-IN', meera).text).toBe('This is Meera, your daughter. They came to share a meal.');
    expect(promptIn('hi-IN', meera)).toEqual({ language: 'hi-IN', text: 'ये Meera हैं, आपकी बेटी। ये आपके साथ खाना खाने आई हैं।' });
    expect(promptIn('te-IN', meera)).toEqual({ language: 'te-IN', text: 'వీరు Meera, మీ కూతురు. వీరు మీతో కలిసి భోజనం చేయడానికి వచ్చారు.' });
  });
  it('covers every choice on the form', () => {
    const relationships = copy.visitor.relationships.filter((r) => r !== 'Other');
    for (const language of ['hi-IN', 'te-IN'] as const) {
      for (const relationship of relationships) {
        for (const purpose of copy.visitor.purposes) expect(promptIn(language, { name: 'A', relationship, purpose }).language).toBe(language);
      }
    }
  });
  it('stays in English for words the nurse typed', () => {
    expect(promptIn('hi-IN', { ...meera, purpose: 'fix the radio' }).language).toBe('en-IN');
    expect(promptIn('te-IN', { ...meera, relationship: 'Neighbour' }).language).toBe('en-IN');
  });
});
