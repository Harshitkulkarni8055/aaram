import { create } from 'zustand';
import { buildSeed } from '@/data/mock';
import type {
  AuditEntry, Category, Decision, Draft, FirstContact, Handover, HandoverRequest, Language, Note, Nurse, Patient, Visitor, VisitorCheck,
} from '@/data/types';
import { canReject, isOpen, moveAssignment, openHandover } from '@/lib/handover';
import { makeId } from '@/lib/id';

export type VisitorInput = {
  patientId: string; name: string; relationship: string; visitPurpose: string;
  consentGiven: boolean; photoUri: string | null; voiceUri: string | null; voiceMs: number;
  promptLanguage: Language;
};

// Everything one home owns. Only the signed-in person's home is ever in the store.
type OrgData = {
  nurses: Nurse[]; patients: Patient[]; notes: Note[]; handovers: Handover[]; requests: HandoverRequest[]; visitors: Visitor[];
  audit: AuditEntry[];
};

type State = OrgData & {
  orgId: string; currentNurseId: string; offline: boolean; draft: Draft | null;
  contacts: Record<string, FirstContact>; checks: VisitorCheck[]; // only with the server
};

type Actions = {
  openHome: (orgId: string, nurseId: string, language: Language, joining?: Nurse) => void;
  startDraft: (patientId: string, source: Draft['source'], language: Language) => void;
  updateDraft: (patch: Partial<Draft>) => void;
  clearDraft: () => void;
  saveNote: () => string | null;
  decideProposal: (noteId: string, proposalId: string, status: Decision) => void;
  setProposalCategory: (noteId: string, proposalId: string, category: Category) => void;
  acknowledgeHandover: (id: string) => void;
  undoAcknowledgeHandover: (id: string) => void;
  handOver: (patientIds: string[], toId: string, message: string) => string[];
  undoHandOver: (ids: string[]) => void;
  rejectHandover: (id: string) => boolean;
  requestHandover: (patientId: string) => void;
  setRoom: (patientId: string, room: string) => void;
  addVisitor: (input: VisitorInput) => void;
  updateVisitor: (id: string, input: VisitorInput) => void;
  setOffline: (on: boolean) => void;
  syncNow: () => void;
  switchNurse: (id: string) => void;
  resetData: () => void;
};

const freshState = (orgId: string, currentNurseId: string): State => ({
  ...buildSeed(Date.now(), orgId), orgId, currentNurseId, offline: false, draft: null, contacts: {}, checks: [],
});

// The other homes, set aside while someone else is signed in. A backend will replace this.
const parked = new Map<string, OrgData>();
const orgDataOf = ({ nurses, patients, notes, handovers, requests, visitors, audit }: State): OrgData =>
  ({ nurses, patients, notes, handovers, requests, visitors, audit });

export const useAppStore = create<State & Actions>()((set, get) => {
  const isAssigned = (s: State, patientId: string) =>
    !!s.nurses.find((n) => n.id === s.currentNurseId)?.assignedPatientIds.includes(patientId);

  const entry = (
    s: State, action: AuditEntry['action'], entity: AuditEntry['entity'], entityId: string, patientId: string,
  ): AuditEntry => ({
    id: makeId('a'), timestamp: Date.now(), actorId: s.currentNurseId, action, entity, entityId, patientId,
  });

  const patchProposal = (notes: Note[], noteId: string, proposalId: string, patch: Partial<Note['proposals'][number]>) =>
    notes.map((n) => n.id !== noteId ? n : {
      ...n, proposals: n.proposals.map((p) => (p.id === proposalId ? { ...p, ...patch } : p)),
    });

  return {
    ...freshState('org1', 'n1'),

    // Runs after sign-in. Loads that home, adds a new member, and puts the chosen language first.
    openHome: (orgId, nurseId, language, joining) => set((s) => {
      if (s.orgId !== orgId) parked.set(s.orgId, orgDataOf(s));
      const home = s.orgId === orgId ? orgDataOf(s) : parked.get(orgId) ?? buildSeed(Date.now(), orgId);
      const staff = joining ? [...home.nurses, joining] : home.nurses;
      return {
        ...home, orgId, currentNurseId: nurseId, draft: null, offline: false,
        nurses: staff.map((n) => (n.id === nurseId ? { ...n, languages: [language, ...n.languages.filter((l) => l !== language)] } : n)),
      };
    }),

    startDraft: (patientId, source, language) =>
      set({ draft: { patientId, source, language, text: '', isSampleTranscript: false, proposals: [] } }),
    updateDraft: (patch) => set((s) => (s.draft ? { draft: { ...s.draft, ...patch } } : s)),
    clearDraft: () => set({ draft: null }),

    saveNote: () => {
      const s = get();
      const d = s.draft;
      if (!d || !d.text.trim() || !isAssigned(s, d.patientId)) return null;
      const id = makeId('note');
      const note: Note = {
        id, patientId: d.patientId, authorId: s.currentNurseId, timestamp: Date.now(), language: d.language,
        originalText: d.text, source: d.source, isSampleTranscript: d.isSampleTranscript,
        syncStatus: 'local', proposals: d.proposals,
      };
      const log = [entry(s, 'create', 'note', id, d.patientId)];
      for (const p of d.proposals) {
        if (p.status === 'pending') continue;
        log.push(entry(s, p.status === 'accepted' ? 'confirm' : 'reject', 'proposal', p.id, d.patientId));
      }
      set({ notes: [note, ...s.notes], audit: [...s.audit, ...log], draft: null });
      if (!s.offline) get().syncNow();
      return id;
    },

    decideProposal: (noteId, proposalId, status) => set((s) => {
      const note = s.notes.find((n) => n.id === noteId);
      if (!note || !isAssigned(s, note.patientId)) return s;
      const pending = status === 'pending';
      // 'undo' keeps a reopened flag apart from a category change ('edit') in the audit log.
      const action = pending ? 'undo' : status === 'accepted' ? 'confirm' : 'reject';
      return {
        notes: patchProposal(s.notes, noteId, proposalId, {
          status, decidedBy: pending ? null : s.currentNurseId, decidedAt: pending ? null : Date.now(),
        }),
        audit: [...s.audit, entry(s, action, 'proposal', proposalId, note.patientId)],
      };
    }),

    setProposalCategory: (noteId, proposalId, category) => set((s) => {
      const note = s.notes.find((n) => n.id === noteId);
      if (!note || !isAssigned(s, note.patientId)) return s;
      return {
        notes: patchProposal(s.notes, noteId, proposalId, {
          category, needsManualCategory: false, status: 'pending', decidedBy: null, decidedAt: null,
        }),
        audit: [...s.audit, entry(s, 'edit', 'proposal', proposalId, note.patientId)],
      };
    }),

    acknowledgeHandover: (id) => set((s) => {
      const h = s.handovers.find((x) => x.id === id);
      if (!h || !isOpen(h) || !isAssigned(s, h.patientId)) return s;
      return {
        handovers: s.handovers.map((x) =>
          x.id === id ? { ...x, acknowledgedBy: s.currentNurseId, acknowledgedAt: Date.now() } : x),
        audit: [...s.audit, entry(s, 'acknowledge', 'handover', id, h.patientId)],
      };
    }),

    undoAcknowledgeHandover: (id) => set((s) => {
      const h = s.handovers.find((x) => x.id === id);
      if (!h || h.acknowledgedAt === null || !isAssigned(s, h.patientId)) return s;
      return {
        handovers: s.handovers.map((x) => (x.id === id ? { ...x, acknowledgedBy: null, acknowledgedAt: null } : x)),
        audit: [...s.audit, entry(s, 'undo', 'handover', id, h.patientId)],
      };
    }),

    handOver: (patientIds, toId, message) => {
      const s = get();
      // The last handover must be reviewed before the patient moves on again.
      const moving = patientIds.filter((id) => isAssigned(s, id) && !openHandover(s.handovers, id));
      if (moving.length === 0 || toId === s.currentNurseId || !s.nurses.some((n) => n.id === toId)) return [];
      const added = moving.map((patientId): Handover => ({
        id: makeId('h'), patientId, shiftEndAt: Date.now(), acknowledgedBy: null, acknowledgedAt: null,
        fromId: s.currentNurseId, message: message.trim(), rejectedBy: null, rejectedAt: null, returned: false,
      }));
      set({
        nurses: moveAssignment(s.nurses, moving, toId),
        handovers: [...s.handovers, ...added],
        requests: s.requests.filter((r) => !moving.includes(r.patientId)),
        audit: [...s.audit, ...added.map((h) => entry(s, 'create', 'handover', h.id, h.patientId))],
      });
      return added.map((h) => h.id);
    },

    // Only the nurse who handed over can take it back, and only before it is acknowledged.
    undoHandOver: (ids) => set((s) => {
      const back = s.handovers.filter((h) => ids.includes(h.id) && h.fromId === s.currentNurseId && !h.returned && isOpen(h));
      if (back.length === 0) return s;
      return {
        nurses: moveAssignment(s.nurses, back.map((h) => h.patientId), s.currentNurseId),
        handovers: s.handovers.filter((h) => !back.includes(h)),
        audit: [...s.audit, ...back.map((h) => entry(s, 'withdraw', 'handover', h.id, h.patientId))],
      };
    }),

    // The patient goes back to the nurse who handed over, as a new handover they must acknowledge.
    // So the patient always has a nurse, and that nurse sees on Home that it came back.
    rejectHandover: (id) => {
      const s = get();
      const h = s.handovers.find((x) => x.id === id);
      const from = s.nurses.find((n) => n.id === h?.fromId);
      if (!h || !from || !isAssigned(s, h.patientId) || !canReject(h, s.currentNurseId)) return false;
      const now = Date.now();
      const back: Handover = {
        id: makeId('h'), patientId: h.patientId, shiftEndAt: now, acknowledgedBy: null, acknowledgedAt: null,
        fromId: s.currentNurseId, message: '', rejectedBy: null, rejectedAt: null, returned: true,
      };
      set({
        nurses: moveAssignment(s.nurses, [h.patientId], from.id),
        handovers: [...s.handovers.map((x) => (x.id === id ? { ...x, rejectedBy: s.currentNurseId, rejectedAt: now } : x)), back],
        requests: s.requests.filter((r) => !(r.patientId === h.patientId && r.byId === from.id)),
        audit: [...s.audit, entry(s, 'reject', 'handover', id, h.patientId)],
      });
      return true;
    },

    requestHandover: (patientId) => set((s) => {
      const asked = s.requests.some((r) => r.patientId === patientId && r.byId === s.currentNurseId);
      if (asked || isAssigned(s, patientId)) return s;
      const id = makeId('r');
      return {
        requests: [...s.requests, { id, patientId, byId: s.currentNurseId, at: Date.now() }],
        audit: [...s.audit, entry(s, 'create', 'request', id, patientId)],
      };
    }),

    setRoom: (patientId, room) => set((s) => {
      if (!isAssigned(s, patientId)) return s;
      return {
        patients: s.patients.map((p) => (p.id === patientId ? { ...p, room: room.trim() || null } : p)),
        audit: [...s.audit, entry(s, 'edit', 'room', patientId, patientId)],
      };
    }),

    updateVisitor: (id, input) => {
      if (!input.consentGiven) throw new Error('Consent is needed before a visitor is saved.');
      set((s) => {
        const old = s.visitors.find((v) => v.id === id);
        if (!old || !isAssigned(s, old.patientId)) return s;
        return {
          visitors: s.visitors.map((v) => (v.id === id ? { ...v, ...input, patientId: old.patientId, consentGiven: true } : v)),
          audit: [...s.audit, entry(s, 'edit', 'visitor', id, old.patientId)],
        };
      });
    },

    addVisitor: (input) => {
      if (!input.consentGiven) throw new Error('Consent is needed before a visitor is saved.');
      set((s) => {
        if (!isAssigned(s, input.patientId)) return s;
        const id = makeId('v');
        const visitor: Visitor = {
          ...input, id, consentGiven: true, visitedAt: Date.now(), consentRecordedBy: s.currentNurseId,
        };
        return {
          visitors: [visitor, ...s.visitors],
          audit: [...s.audit, entry(s, 'create', 'visitor', id, input.patientId)],
        };
      });
    },

    setOffline: (on) => {
      set({ offline: on });
      if (!on) get().syncNow();
    },

    syncNow: () => set((s) => {
      const local = s.notes.filter((n) => n.syncStatus === 'local');
      if (local.length === 0) return s;
      return {
        notes: s.notes.map((n) => (n.syncStatus === 'local' ? { ...n, syncStatus: 'synced' as const } : n)),
        audit: [...s.audit, ...local.map((n) => entry(s, 'sync', 'note', n.id, n.patientId))],
      };
    }),

    switchNurse: (id) => set((s) => (s.nurses.some((n) => n.id === id) ? { currentNurseId: id, draft: null } : s)),
    // People who signed up stay, without patients, so nobody is locked out of their own session.
    resetData: () => set((s) => {
      const fresh = freshState(s.orgId, s.currentNurseId);
      const joined = s.nurses.filter((n) => !fresh.nurses.some((f) => f.id === n.id)).map((n) => ({ ...n, assignedPatientIds: [] }));
      const nurses = [...fresh.nurses, ...joined].map((n) => ({ ...n, languages: s.nurses.find((o) => o.id === n.id)?.languages ?? n.languages }));
      return { ...fresh, nurses };
    }),
  };
});
