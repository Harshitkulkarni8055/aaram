import { describe, expect, it } from 'vitest';
import { cleanPurpose, isVaguePurpose } from './visit';

describe('visit purpose', () => {
  it.each(['idk', 'IDK.', 'don’t know', 'I dont know', 'n/a', 'visit', '...', 'ab'])('asks again for %j', (text) =>
    expect(isVaguePurpose(text)).toBe(true));
  it.each(['bring family photographs', 'visit the garden together', 'eat lunch', 'फोटो दिखाने'])('accepts %j', (text) =>
    expect(isVaguePurpose(text)).toBe(false));
  it('drops the full stop, because the sentence adds one', () => {
    expect(cleanPurpose(' share a meal. ')).toBe('share a meal');
  });
});
