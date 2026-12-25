import { parseNote } from '@/lib/parseNote';
import type { Category, Handover, HandoverRequest, Language, Note, Nurse, Patient, Visitor } from './types';

// All people are invented.
const nurses: Nurse[] = [
  { id: 'n1', name: 'Asha Deshmukh', languages: ['en-IN', 'hi-IN'], assignedPatientIds: ['p1', 'p2'] },
  { id: 'n2', name: 'Lakshmi Reddy', languages: ['te-IN', 'en-IN'], assignedPatientIds: ['p3', 'p4'] },
  { id: 'n3', name: 'Daniel Thomas', languages: ['en-IN'], assignedPatientIds: ['p5', 'p6'] },
];

const patient = (id: string, name: string, age: number, isDementia: boolean, communicationNeeds: string[]): Patient =>
  ({ id, name, room: null, age, photoUri: null, isDementia, communicationNeeds });

const patients: Patient[] = [
  patient('p1', 'Kamala Iyer', 78, true, ['Speak slowly', 'Use short sentences']),
  patient('p2', 'Raghunath Patil', 81, false, ['Hard of hearing in the left ear']),
  patient('p3', 'Venkat Rao', 74, false, ['Prefers Telugu']),
  patient('p4', 'Savitri Naidu', 83, true, ['Prefers Telugu', 'Face her when speaking']),
  patient('p5', 'George Mathew', 76, false, ['Wears glasses for reading']),
  patient('p6', 'Noor Begum', 80, false, ['Give extra time to answer']),
];

type Seed = {
  id: string; patientId: string; authorId: string; hours: number; source: 'voice' | 'typed';
  text: string; decisions: string; language?: Language; category?: Category;
};

const seeds: Seed[] = [
  { id: 's1', patientId: 'p1', authorId: 'n2', hours: 3, source: 'typed', text: 'Likes the radio on while eating. Gets confused after sunset and needs help finding the room.', decisions: 'AA' },
  { id: 's2', patientId: 'p1', authorId: 'n3', hours: 5, source: 'voice', text: 'Asked for Meera twice this evening. Won’t eat if the plate is too full.', decisions: 'PA' },
  { id: 's3', patientId: 'p1', authorId: 'n1', hours: 26, source: 'voice', text: 'कमला जी को सुबह की चाय में चीनी नहीं चाहिए।', decisions: 'A', language: 'hi-IN', category: 'avoid' },
  { id: 's4', patientId: 'p2', authorId: 'n2', hours: 4, source: 'typed', text: 'Family brought a new tablet strip, 5 mg, for the morning.', decisions: 'P' },
  { id: 's5', patientId: 'p2', authorId: 'n3', hours: 14, source: 'typed', text: 'Enjoys the morning newspaper. Avoid spicy food at dinner.', decisions: 'AA' },
  { id: 's6', patientId: 'p2', authorId: 'n1', hours: 28, source: 'typed', text: 'Knee pain while climbing the steps.', decisions: 'A' },
  { id: 's7', patientId: 'p3', authorId: 'n2', hours: 6, source: 'voice', text: 'వెంకట్ గారికి రాత్రి గదిలో లైట్ వెలుగుతూ ఉండాలి.', decisions: 'P', language: 'te-IN' },
  { id: 's8', patientId: 'p3', authorId: 'n1', hours: 20, source: 'typed', text: 'Is allergic to penicillin. Prefers a bath before breakfast.', decisions: 'AA' },
  { id: 's9', patientId: 'p4', authorId: 'n2', hours: 7, source: 'typed', text: 'Prefers to be called Amma.', decisions: 'A' },
  { id: 's10', patientId: 'p4', authorId: 'n3', hours: 15, source: 'typed', text: 'Was agitated during the thunderstorm and settled with music.', decisions: 'A' },
  { id: 's11', patientId: 'p5', authorId: 'n3', hours: 8, source: 'typed', text: 'Likes to sit in the garden after tea.', decisions: 'A' },
  { id: 's12', patientId: 'p5', authorId: 'n1', hours: 22, source: 'typed', text: 'Refuses help with buttons. Give time to finish.', decisions: 'AP' },
  { id: 's13', patientId: 'p6', authorId: 'n3', hours: 9, source: 'typed', text: 'Wants the window open at night.', decisions: 'A' },
  { id: 's14', patientId: 'p6', authorId: 'n2', hours: 23, source: 'typed', text: 'Dislikes milk in the evening.', decisions: 'A' },
];

export function buildSeed(now: number) {
  const ago = (h: number) => now - h * 3_600_000;

  const notes = seeds.map((s): Note => {
    const language = s.language ?? 'en-IN';
    const timestamp = ago(s.hours);
    return {
      id: s.id, patientId: s.patientId, authorId: s.authorId, timestamp, language,
      originalText: s.text, source: s.source, isSampleTranscript: false, syncStatus: 'synced',
      proposals: parseNote(s.text, language).map((p, i) => {
        const accepted = s.decisions[i] === 'A';
        return {
          id: `${s.id}-${i}`,
          text: p.text,
          category: s.category ?? p.category,
          needsManualCategory: s.category ? false : p.needsManualCategory,
          status: accepted ? 'accepted' : 'pending',
          decidedBy: accepted ? s.authorId : null,
          decidedAt: accepted ? timestamp : null,
        };
      }),
    };
  });

  const handovers: Handover[] = patients.map((p) => ({
    id: `h-${p.id}-1`, patientId: p.id, shiftEndAt: ago(10),
    acknowledgedBy: nurses.find((n) => n.assignedPatientIds.includes(p.id))?.id ?? null,
    acknowledgedAt: ago(9.5), fromId: null, message: '',
  }));
  handovers.push({ id: 'h-p1-2', patientId: 'p1', shiftEndAt: ago(2), acknowledgedBy: null, acknowledgedAt: null, fromId: 'n3', message: '' });

  const visitor = (id: string, name: string, relationship: string, visitPurpose: string, hours: number): Visitor => ({
    id, patientId: 'p1', name, relationship, visitPurpose, visitedAt: ago(hours),
    consentGiven: true, consentRecordedBy: 'n1', photoUri: null, voiceUri: null, voiceMs: 0,
  });

  return {
    nurses, patients, notes, handovers, requests: [] as HandoverRequest[],
    visitors: [
      visitor('v1', 'Meera Iyer', 'Daughter', 'bring family photographs', 50),
      visitor('v2', 'Suresh Iyer', 'Son', 'celebrate a birthday', 170),
    ],
  };
}
