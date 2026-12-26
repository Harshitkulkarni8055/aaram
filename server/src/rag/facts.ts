import type { PatientScope } from "../services/patient-scope.service.js";
import type { Page, Period } from "../validation.js";

const PAGE = 100;

export async function readAll<T>(list: (page: Page) => Promise<T[]>): Promise<T[]> {
  const all: T[] = [];
  for (;;) {
    const rows = await list({ limit: PAGE, offset: all.length });
    all.push(...rows);
    if (rows.length < PAGE) return all;
  }
}

/** What nurses have decided about a patient's notes. */
export async function readFacts(scope: PatientScope, period?: Period) {
  const [confirmed, pending, rejected] = await Promise.all([
    readAll((page) => scope.listConfirmedFacts(page, period)),
    readAll((page) => scope.listPendingFacts(page, period)),
    readAll((page) => scope.listRejectedFacts(page, period)),
  ]);
  // A decision about an older version of a note says nothing about its corrected text.
  const current = [confirmed, pending, rejected].map(
    (facts) =>
      new Set(facts.filter((f) => f.source_is_current).map((f) => f.source_observation_id))
  );
  return {
    confirmed,
    pending,
    rejected,
    hasRejected: (noteId: string) => current[2].has(noteId),
    /** A note with no facts yet has not been checked by a nurse either. */
    isConfirmed: (noteId: string) =>
      current[0].has(noteId) && !current[1].has(noteId) && !current[2].has(noteId),
  };
}
