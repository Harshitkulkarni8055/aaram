import { pool } from "../db/pool.js";
import { HttpError } from "../errors.js";
import { hasPatientAccess } from "../middleware/patient-access.middleware.js";
import { searchObservations } from "../repositories/observation.repository.js";
import type { AuthUser } from "../types/auth.js";
import {
  id,
  parse,
  parsePeriod,
  text,
  type Page,
  type Period,
} from "../validation.js";
import { listCardFields } from "./card-field.service.js";
import { searchByEmbedding } from "./embedding.service.js";
import { getObservation, listObservations } from "./observation.service.js";

/**
 * Read access to one patient on behalf of one user, for retrieval code.
 * Open a new scope per request: access is checked only when it is opened.
 */
export async function openPatientScope(user: AuthUser, patientId: string) {
  const patient = parse(id, patientId);

  if (!(await hasPatientAccess(user, patient))) {
    throw new HttpError(404, "Patient not found or unavailable");
  }

  return {
    patientId: patient,
    /** A period selects notes observed, saved or corrected in it. */
    listNotes: async (page: Page, period?: Period) =>
      listObservations(patient, page, period && parsePeriod(period)),
    getNote: (observationId: string) =>
      getObservation(patient, parse(id, observationId)),
    /** A period selects facts by their source note, as in listNotes. */
    listConfirmedFacts: async (page: Page, period?: Period) =>
      listCardFields(patient, "confirmed", page, period && parsePeriod(period)),
    /** Not reviewed by a nurse yet: never present these as established. */
    listPendingFacts: async (page: Page, period?: Period) =>
      listCardFields(patient, "pending", page, period && parsePeriod(period)),
    /** Judged wrong by a nurse: use only to warn about the source note. */
    listRejectedFacts: async (page: Page, period?: Period) =>
      listCardFields(patient, "rejected", page, period && parsePeriod(period)),
    /** Full-text matches in current note text, newest first and unranked. */
    searchNotes: async (query: string, page: Page) =>
      searchObservations(pool, patient, parse(text(500), query), page),
    /** Closest current notes first. Needs migration 007 (pgvector). */
    searchSimilarNotes: async (model: string, embedding: number[], page: Page) =>
      searchByEmbedding(patient, model, embedding, page),
  };
}

export type PatientScope = Awaited<ReturnType<typeof openPatientScope>>;
