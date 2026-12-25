import { create } from 'zustand';
import { buildSeed } from '@/data/mock';
import type {
  AuditEntry, Category, Decision, Draft, Handover, HandoverRequest, Language, Note, Nurse, Patient, Visitor,
} from '@/data/types';
import { moveAssignment, openHandover } from '@/lib/handover';
import { makeId } from '@/lib/id';

export type VisitorInput = {
  patientId: string; name: string; relationship: string; visitPurpose: string;
  consentGiven: boolean; photoUri: string | null; voiceUri: string | null; voiceMs: number;
};

type State = {
  nurses: Nurse[]; patients: Patient[]; notes: Note[]; handovers: Handover[]; requests: HandoverRequest[]; visitors: Visitor[];
  audit: AuditEntry[]; currentNurseId: string; offline: boolean; draft: Draft | null;
};

type Actions = {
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
  requestHandover: (patientId: string) => void;
  setRoom: (patientId: string, room: string) => void;
  addVisitor: (input: VisitorInput) => void;
  updateVisitor: (id: string, input: VisitorInput) => void;
  setOffline: (on: boolean) => void;
  syncNow: () => void;
  switchNurse: (id: string) => void;
  resetData: () => void;
};

const freshState = (): State => ({
  ...buildSeed(Date.now()), audit: [], currentNurseId: 'n1', offline: false, draft: null,
});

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
    ...freshState(),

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
      if (!h || h.acknowledgedAt !== null || !isAssigned(s, h.patientId)) return s;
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
        fromId: s.currentNurseId, message: message.trim(),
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
      const back = s.handovers.filter((h) => ids.includes(h.id) && h.fromId === s.currentNurseId && h.acknowledgedAt === null);
      if (back.length === 0) return s;
      return {
        nurses: moveAssignment(s.nurses, back.map((h) => h.patientId), s.currentNurseId),
        handovers: s.handovers.filter((h) => !back.includes(h)),
        audit: [...s.audit, ...back.map((h) => entry(s, 'reject', 'handover', h.id, h.patientId))],
      };
    }),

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
    resetData: () => set(freshState()),
  };
});
