export type Category = 'allergy' | 'medication' | 'avoid' | 'preference' | 'care_need' | 'other';
export type ParsedProposal = { category: Category; text: string; needsManualCategory: boolean };

// Order is precedence. The first match wins; one sentence gives one proposal.
const RULES: [Category, RegExp][] = [
  ['allergy', /\b(allergy|allergies|allergic)\b/i],
  ['medication', /\b(medicines?|tablets?|insulin|doses?|prescribed)\b|(^|[^a-z])mg\b/i],
  ['avoid', /\b(refuses|dislikes|avoid(s|ed|ing)?)\b|\bdoesn['’]t like\b|\bwon['’]t\b/i],
  ['preference', /\b(likes|prefers|wants|enjoys)\b/i],
  ['care_need', /\b(falls?|falling|fallen|pain|painful|confused|agitated|wandering|needs help)\b/i],
];
const TITLE = /(^|\s)(mr|mrs|ms|dr)$/i;

export function splitSentences(text: string): string[] {
  const out: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (!'.!?\n'.includes(c)) continue;
    if (c === '.' && /\d/.test(text[i - 1] ?? '') && /\d/.test(text[i + 1] ?? '')) continue; // 2.5 mg
    if (c === '.' && TITLE.test(text.slice(start, i))) continue; // Dr. Rao
    while (i + 1 < text.length && '.!?'.includes(text[i + 1])) i++;
    out.push(text.slice(start, i + 1).trim());
    start = i + 1;
  }
  out.push(text.slice(start).trim());
  return out.filter((s) => /[\p{L}\p{N}]/u.test(s));
}

export function parseNote(text: string, language: string): ParsedProposal[] {
  const whole = text.trim();
  if (!whole) return [];
  if (!language.startsWith('en')) return [{ category: 'other', text: whole, needsManualCategory: true }];
  return splitSentences(whole).map((s) => ({
    category: RULES.find(([, re]) => re.test(s))?.[0] ?? 'other',
    text: s,
    needsManualCategory: false,
  }));
}
