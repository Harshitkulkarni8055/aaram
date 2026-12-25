const EMPTY_WORDS = /^(i\s*d\s*k|dunno|(i )?(do\s?n['’]?t|do not) know|not sure|unknown|nothing|none|no reason|n\/?a|na|test(ing)?|visit(ing)?|just visiting|see|meet|come|abc|xyz)$/i;

export const cleanPurpose = (text: string) => text.trim().replace(/\.+$/, '').trim();

// Catches answers such as "idk" that would be read to the patient word for word.
export function isVaguePurpose(text: string): boolean {
  const clean = cleanPurpose(text);
  return EMPTY_WORDS.test(clean) || clean.replace(/[^\p{L}\p{M}]/gu, '').length < 4;
}
