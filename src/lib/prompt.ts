import type { Language } from '@/data/types';

type Person = { name: string; relationship: string; purpose: string };

export const promptInEnglish = ({ name, relationship, purpose }: Person) =>
  `This is ${name}, your ${relationship.toLowerCase()}. They came to ${purpose}.`;

// Fixed sentences for the choices on the visitor form, keyed by the English choice. Nothing here is machine translated.
// Both use the respectful plural. Hindi changes the verb for a daughter; the other choices do not say, so none is guessed.
const hindi = {
  relationships: {
    Daughter: 'आपकी बेटी', Son: 'आपके बेटे', Spouse: 'आपके जीवनसाथी', Sibling: 'आपके भाई-बहनों में से एक', Friend: 'आपके दोस्त',
  } as Record<string, string>,
  purposes: {
    'spend time together': 'आपके साथ समय बिताने', 'share a meal': 'आपके साथ खाना खाने',
    'bring family photographs': 'परिवार की तस्वीरें लेकर', 'celebrate a birthday': 'जन्मदिन मनाने',
  } as Record<string, string>,
};
const telugu = {
  relationships: {
    Daughter: 'మీ కూతురు', Son: 'మీ కొడుకు', Spouse: 'మీ జీవిత భాగస్వామి', Sibling: 'మీ తోబుట్టువు', Friend: 'మీ ఫ్రెండ్',
  } as Record<string, string>,
  purposes: {
    'spend time together': 'మీతో సమయం గడపడానికి', 'share a meal': 'మీతో కలిసి భోజనం చేయడానికి',
    'bring family photographs': 'కుటుంబ ఫోటోలు తీసుకుని', 'celebrate a birthday': 'పుట్టినరోజు జరుపుకోవడానికి',
  } as Record<string, string>,
};

// The sentence the patient hears. Words the nurse typed have no translation yet, so the whole sentence stays in English.
export function promptIn(language: Language, person: Person): { text: string; language: Language } {
  const words = language === 'hi-IN' ? hindi : language === 'te-IN' ? telugu : null;
  const relationship = words?.relationships[person.relationship];
  const purpose = words?.purposes[person.purpose];
  if (!relationship || !purpose) return { text: promptInEnglish(person), language: 'en-IN' };
  if (language === 'te-IN') return { text: `వీరు ${person.name}, ${relationship}. వీరు ${purpose} వచ్చారు.`, language };
  const came = person.relationship === 'Daughter' ? 'आई' : 'आए';
  return { text: `ये ${person.name} हैं, ${relationship}। ये ${purpose} ${came} हैं।`, language };
}
