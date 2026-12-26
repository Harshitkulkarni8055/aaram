import type { Category } from '@/lib/parseNote';
export type { Category };

export type Language = 'en-IN' | 'hi-IN' | 'te-IN';
export type Decision = 'pending' | 'accepted' | 'rejected';
export type SyncStatus = 'local' | 'synced';

// Staff join with the exact name and ID of their home. A person belongs to one organization.
export type Organization = { id: string; name: string; code: string };
export type Role = 'nurse' | 'caretaker';

// The first language is the one the person prefers. They choose it each time they sign in.
export type Nurse = { id: string; name: string; role: Role; languages: Language[]; assignedPatientIds: string[] };

export type Patient = {
  id: string; name: string; room: string | null; age: number | null;
  photoUri: string | null; isDementia: boolean; communicationNeeds: string[];
  language: Language; // the one the patient knows best
};

export type Proposal = {
  id: string; category: Category; text: string; status: Decision;
  needsManualCategory: boolean; decidedBy: string | null; decidedAt: number | null;
  // Only from the server: the words in the note behind the fact, and the confirmed fact it would replace.
  excerpt?: string;
  conflict?: { id: string; text: string; category: Category };
};

export type Note = {
  id: string; patientId: string; authorId: string; timestamp: number;
  language: Language; originalText: string; source: 'voice' | 'typed';
  isSampleTranscript: boolean; syncStatus: SyncStatus; proposals: Proposal[];
};

export type Handover = {
  id: string; patientId: string; shiftEndAt: number;
  acknowledgedBy: string | null; acknowledgedAt: number | null;
  fromId: string | null; message: string;
  rejectedBy: string | null; rejectedAt: number | null;
  returned: boolean; // came back because the other nurse rejected it, so it cannot be rejected again
};

// A nurse without access asks the assigned nurse to hand a patient over.
export type HandoverRequest = { id: string; patientId: string; byId: string; at: number };

export type Visitor = {
  id: string; patientId: string; name: string; relationship: string; visitPurpose: string;
  visitedAt: number; consentGiven: true; consentRecordedBy: string; photoUri: string | null;
  voiceUri: string | null; voiceMs: number;
  promptLanguage: Language; // what the patient hears the reminder in
};

// Only from the server: who to call first, and whether they know each visitor.
export type FirstContact = { name: string; relationship: string; email: string; phone: string; updatedAt: string };
export type VisitorCheck = {
  id: string; patientId: string; name: string; relationship: string; addedAt: number;
  status: 'not_checked' | 'waiting' | 'approved' | 'refused';
  contactName: string; checkedAt: number | null; calledBy: string | null; // null: answered by email
  emailSent: boolean; expiresAt: number | null;
};

export type AuditEntry = {
  id: string; timestamp: number; actorId: string;
  action: 'create' | 'edit' | 'confirm' | 'reject' | 'acknowledge' | 'undo' | 'sync' | 'withdraw';
  entity: 'note' | 'proposal' | 'handover' | 'visitor' | 'request' | 'room'; entityId: string; patientId: string;
};

export type Draft = {
  patientId: string; source: 'voice' | 'typed'; language: Language; text: string;
  isSampleTranscript: boolean; proposals: Proposal[];
};
