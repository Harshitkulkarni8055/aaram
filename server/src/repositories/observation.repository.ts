import type { Db } from "../db/transaction.js";
import type { Page, Period } from "../validation.js";

export interface NewObservation {
  capture_type: "voice" | "text";
  raw_transcript: string;
  audio_ref?: string | undefined;
  language: string;
  client_note_id: string;
  observed_at?: string | undefined;
}

export interface Observation {
  id: string;
  patient_id: string;
  author_name: string;
  raw_transcript: string;
  current_text: string;
  /** The revision that current_text comes from; null for the original. */
  revision_id: string | null;
  revision_number: number;
  observed_at: Date;
  created_at: Date;
}

export interface Revision {
  id: string;
  revision_number: number;
}

export const SELECT_OBSERVATION = `
  SELECT o.id, o.patient_id, o.author_id, u.full_name AS author_name,
         o.capture_type, o.raw_transcript,
         COALESCE(r.revised_text, o.raw_transcript) AS current_text,
         r.id AS revision_id,
         COALESCE(r.revision_number, 0) AS revision_number,
         o.audio_ref, o.language, o.client_note_id,
         o.observed_at, o.created_at,
         (
           SELECT j.status FROM processing_jobs j
           WHERE j.observation_id = o.id
             AND j.revision_id IS NOT DISTINCT FROM r.id
             AND j.job_type = 'structure_note'
         ) AS processing_status
  FROM observations o
  JOIN users u ON u.id = o.author_id
  LEFT JOIN LATERAL (
    SELECT id, revised_text, revision_number
    FROM observation_revisions
    WHERE observation_id = o.id
    ORDER BY revision_number DESC
    LIMIT 1
  ) r ON TRUE`;

/**
 * Matches notes observed, saved or corrected in the period, so that a late
 * entry reaches the next handover. Null bounds match everything.
 */
export const noteInPeriod = (start: string, end: string) => {
  const period = `tstzrange(${start}::timestamptz, ${end}::timestamptz)`;
  return `(o.observed_at <@ ${period} OR o.created_at <@ ${period} OR EXISTS (
    SELECT 1 FROM observation_revisions p
    WHERE p.observation_id = o.id AND p.created_at <@ ${period}
  ))`;
};

const REVISION_COLUMNS = `id, observation_id, edited_by,
  (SELECT u.full_name FROM users u WHERE u.id = edited_by) AS edited_by_name,
  revised_text,
  revision_number, edit_reason, created_at`;

export async function listObservations(
  db: Db,
  patientId: string,
  page: Page,
  period?: Period
) {
  const result = await db.query<Observation>(
    `${SELECT_OBSERVATION}
     WHERE o.patient_id = $1 AND ${noteInPeriod("$4", "$5")}
     ORDER BY o.observed_at DESC, o.id DESC
     LIMIT $2 OFFSET $3`,
    [
      patientId,
      page.limit,
      page.offset,
      period?.period_start,
      period?.period_end,
    ]
  );
  return result.rows;
}

export async function searchObservations(
  db: Db,
  patientId: string,
  query: string,
  page: Page
) {
  const result = await db.query<Observation>(
    `${SELECT_OBSERVATION}
     WHERE o.patient_id = $1
       AND to_tsvector('simple', COALESCE(r.revised_text, o.raw_transcript))
           @@ websearch_to_tsquery('simple', $2)
     ORDER BY o.observed_at DESC, o.id DESC
     LIMIT $3 OFFSET $4`,
    [patientId, query, page.limit, page.offset]
  );
  return result.rows;
}

export async function findObservation(
  db: Db,
  patientId: string,
  observationId: string
): Promise<Observation | undefined> {
  const result = await db.query<Observation>(
    `${SELECT_OBSERVATION} WHERE o.id = $1 AND o.patient_id = $2`,
    [observationId, patientId]
  );
  return result.rows[0];
}

export async function findByClientNoteId(
  db: Db,
  authorId: string,
  clientNoteId: string
): Promise<Observation | undefined> {
  const result = await db.query<Observation>(
    `${SELECT_OBSERVATION}
     WHERE o.author_id = $1 AND o.client_note_id = $2`,
    [authorId, clientNoteId]
  );
  return result.rows[0];
}

/** Returns false if the author already used this client_note_id. */
export async function insertObservation(
  db: Db,
  patientId: string,
  authorId: string,
  note: NewObservation
): Promise<boolean> {
  const result = await db.query(
    `INSERT INTO observations
       (patient_id, author_id, capture_type, raw_transcript, audio_ref,
        language, client_note_id, observed_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8::timestamptz, NOW()))
     ON CONFLICT (author_id, client_note_id) DO NOTHING`,
    [
      patientId,
      authorId,
      note.capture_type,
      note.raw_transcript,
      note.audio_ref,
      note.language,
      note.client_note_id,
      note.observed_at,
    ]
  );
  return result.rowCount === 1;
}

/** Serializes corrections of one observation. */
export async function lockObservation(
  db: Db,
  observationId: string
): Promise<void> {
  await db.query("SELECT 1 FROM observations WHERE id = $1 FOR NO KEY UPDATE", [
    observationId,
  ]);
}

export async function listRevisions(db: Db, observationId: string) {
  const result = await db.query<Revision>(
    `SELECT ${REVISION_COLUMNS}
     FROM observation_revisions
     WHERE observation_id = $1
     ORDER BY revision_number`,
    [observationId]
  );
  return result.rows;
}

export async function insertRevision(
  db: Db,
  revision: {
    observationId: string;
    editedBy: string;
    text: string;
    number: number;
    reason?: string | undefined;
  }
): Promise<Revision> {
  const result = await db.query<Revision>(
    `INSERT INTO observation_revisions
       (observation_id, edited_by, revised_text, revision_number, edit_reason)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING ${REVISION_COLUMNS}`,
    [
      revision.observationId,
      revision.editedBy,
      revision.text,
      revision.number,
      revision.reason,
    ]
  );
  return result.rows[0]!;
}

/** Counts how many of the given observations belong to the patient. */
export async function countForPatient(
  db: Db,
  patientId: string,
  observationIds: string[]
): Promise<number> {
  const result = await db.query<{ count: number }>(
    `SELECT COUNT(*)::int AS count FROM observations
     WHERE patient_id = $1 AND id = ANY($2::uuid[])`,
    [patientId, observationIds]
  );
  return result.rows[0]!.count;
}
