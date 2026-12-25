import type { Category } from '@/lib/parseNote';
export type { Category };

export type Language = 'en-IN' | 'hi-IN' | 'te-IN';
export type Decision = 'pending' | 'accepted' | 'rejected';
export type SyncStatus = 'local' | 'synced';

export type Nurse = { id: string; name: string; languages: Language[]; assignedPatientIds: string[] };

export type Patient = {
  id: string; name: string; room: string | null; age: number;
  photoUri: string | null; isDementia: boolean; communicationNeeds: string[];
};

export type Proposal = {
  id: string; category: Category; text: string; status: Decision;
  needsManualCategory: boolean; decidedBy: string | null; decidedAt: number | null;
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
};

// A nurse without access asks the assigned nurse to hand a patient over.
export type HandoverRequest = { id: string; patientId: string; byId: string; at: number };

export type Visitor = {
  id: string; patientId: string; name: string; relationship: string; visitPurpose: string;
  visitedAt: number; consentGiven: true; consentRecordedBy: string; photoUri: string | null;
  voiceUri: string | null; voiceMs: number;
};

export type AuditEntry = {
  id: string; timestamp: number; actorId: string;
  action: 'create' | 'edit' | 'confirm' | 'reject' | 'acknowledge' | 'undo' | 'sync';
  entity: 'note' | 'proposal' | 'handover' | 'visitor' | 'request' | 'room'; entityId: string; patientId: string;
};

export type Draft = {
  patientId: string; source: 'voice' | 'typed'; language: Language; text: string;
  isSampleTranscript: boolean; proposals: Proposal[];
};
