import { parseNote } from '@/lib/parseNote';
import type { AuditEntry, Category, Handover, HandoverRequest, Language, Note, Nurse, Organization, Patient, Visitor } from './types';

// All people and homes are invented.
export const organizations: Organization[] = [
  { id: 'org1', name: 'Aaram Care Home', code: 'AARAM-2026' },
  { id: 'org2', name: 'Shanti Nivas', code: 'SHANTI-2026' },
];

// Sign-in details for the demo. Everyone uses the same password.
export const DEMO_PASSWORD = 'aaram-demo';
export const demoAccounts = [
  { nurseId: 'n1', orgId: 'org1', email: 'asha@example.com' },
  { nurseId: 'n2', orgId: 'org1', email: 'lakshmi@example.com' },
  { nurseId: 'n3', orgId: 'org1', email: 'daniel@example.com' },
  { nurseId: 'n4', orgId: 'org2', email: 'farah@example.com' },
];

const nurses: Nurse[] = [
  { id: 'n1', name: 'Asha Deshmukh', role: 'nurse', languages: ['en-IN', 'hi-IN'], assignedPatientIds: ['p1', 'p2'] },
  { id: 'n2', name: 'Lakshmi Reddy', role: 'nurse', languages: ['te-IN', 'en-IN'], assignedPatientIds: ['p3', 'p4'] },
  { id: 'n3', name: 'Daniel Thomas', role: 'caretaker', languages: ['en-IN'], assignedPatientIds: ['p5', 'p6'] },
];

const patient = (id: string, name: string, age: number, isDementia: boolean, language: Language, communicationNeeds: string[]): Patient =>
  ({ id, name, room: null, age, photoUri: null, isDementia, language, communicationNeeds });

const patients: Patient[] = [
  patient('p1', 'Kamala Iyer', 78, true, 'hi-IN', ['Speak slowly', 'Use short sentences']),
  patient('p2', 'Raghunath Patil', 81, false, 'hi-IN', ['Hard of hearing in the left ear']),
  patient('p3', 'Venkat Rao', 74, false, 'te-IN', ['Prefers Telugu']),
  patient('p4', 'Savitri Naidu', 83, true, 'te-IN', ['Prefers Telugu', 'Face her when speaking']),
  patient('p5', 'George Mathew', 76, false, 'en-IN', ['Wears glasses for reading']),
  patient('p6', 'Noor Begum', 80, false, 'hi-IN', ['Give extra time to answer']),
];

// A second home, with its own staff and patients. Neither home can see the other.
const otherNurses: Nurse[] = [
  { id: 'n4', name: 'Farah Khan', role: 'nurse', languages: ['en-IN', 'hi-IN'], assignedPatientIds: ['p7'] },
];
const otherPatients: Patient[] = [patient('p7', 'Leela Menon', 79, true, 'hi-IN', ['Speak slowly'])];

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

const otherSeeds: Seed[] = [
  { id: 's15', patientId: 'p7', authorId: 'n4', hours: 5, source: 'typed', text: 'Likes old film songs in the afternoon.', decisions: 'A' },
];

export function buildSeed(now: number, orgId = 'org1') {
  if (orgId === 'org1') return buildHome(now, { nurses, patients, seeds });
  if (orgId === 'org2') return buildHome(now, { nurses: otherNurses, patients: otherPatients, seeds: otherSeeds });
  return buildHome(now, { nurses: [], patients: [], seeds: [] });
}

function buildHome(now: number, { nurses, patients, seeds }: { nurses: Nurse[]; patients: Patient[]; seeds: Seed[] }) {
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
    acknowledgedAt: ago(9.5), fromId: null, message: '', rejectedBy: null, rejectedAt: null, returned: false,
  }));
  if (patients.some((p) => p.id === 'p1')) {
    handovers.push({
      id: 'h-p1-2', patientId: 'p1', shiftEndAt: ago(2), acknowledgedBy: null, acknowledgedAt: null, fromId: 'n3', message: '',
      rejectedBy: null, rejectedAt: null, returned: false,
    });
  }

  const visitor = (id: string, name: string, relationship: string, visitPurpose: string, hours: number): Visitor => ({
    id, patientId: 'p1', name, relationship, visitPurpose, visitedAt: ago(hours),
    consentGiven: true, consentRecordedBy: 'n1', photoUri: null, voiceUri: null, voiceMs: 0, promptLanguage: 'hi-IN',
  });

  // What the staff already did, so the Central Log starts with activity. Oldest first, like the live log.
  const audit = [
    ...notes.flatMap((n): AuditEntry[] => [
      { id: `a-${n.id}`, timestamp: n.timestamp, actorId: n.authorId, action: 'create', entity: 'note', entityId: n.id, patientId: n.patientId },
      ...n.proposals.filter((p) => p.status === 'accepted').map((p): AuditEntry => ({
        id: `a-${p.id}`, timestamp: n.timestamp, actorId: n.authorId, action: 'confirm', entity: 'proposal', entityId: p.id, patientId: n.patientId,
      })),
    ]),
    ...handovers.flatMap((h): AuditEntry[] => [
      ...(h.fromId ? [{
        id: `a-${h.id}`, timestamp: h.shiftEndAt, actorId: h.fromId, action: 'create' as const, entity: 'handover' as const, entityId: h.id, patientId: h.patientId,
      }] : []),
      ...(h.acknowledgedBy && h.acknowledgedAt ? [{
        id: `a-${h.id}-ack`, timestamp: h.acknowledgedAt, actorId: h.acknowledgedBy, action: 'acknowledge' as const, entity: 'handover' as const, entityId: h.id, patientId: h.patientId,
      }] : []),
    ]),
  ].sort((a, b) => a.timestamp - b.timestamp);

  return {
    nurses, patients, notes, handovers, audit, requests: [] as HandoverRequest[],
    visitors: !patients.some((p) => p.id === 'p1') ? [] : [
      visitor('v1', 'Meera Iyer', 'Daughter', 'bring family photographs', 50),
      visitor('v2', 'Suresh Iyer', 'Son', 'celebrate a birthday', 170),
    ],
  };
}
