import type { Db } from "../db/transaction.js";
import type { Page } from "../validation.js";
import { SELECT_OBSERVATION, type Observation } from "./observation.repository.js";

export interface NoteVersion {
  observation_id: string;
  revision_id: string | null; // null: the original note
}

export interface NoteToEmbed extends NoteVersion {
  text: string;
  language: string;
}

export interface SimilarNote extends Observation {
  /** Cosine distance: 0 is the same direction, 2 the opposite. */
  distance: number;
}

/** Returns undefined if there is no such version of the note. */
export async function findVersionPatient(
  db: Db,
  version: NoteVersion
): Promise<string | undefined> {
  const result = await db.query<{ patient_id: string }>(
    `SELECT o.patient_id FROM observations o
     WHERE o.id = $1 AND ($2::uuid IS NULL OR EXISTS (
       SELECT 1 FROM observation_revisions r
       WHERE r.id = $2 AND r.observation_id = o.id
     ))`,
    [version.observation_id, version.revision_id]
  );
  return result.rows[0]?.patient_id;
}

/** Returns false if this version already has a vector from the model. */
export async function insertEmbedding(
  db: Db,
  patientId: string,
  row: NoteVersion & { model: string; embedding: number[] }
): Promise<boolean> {
  const result = await db.query(
    `INSERT INTO note_embeddings
       (observation_id, revision_id, patient_id, model, embedding)
     VALUES ($1, $2, $3, $4, $5::public.vector)
     ON CONFLICT ON CONSTRAINT unique_embedding_per_version_model DO NOTHING`,
    [
      row.observation_id,
      row.revision_id,
      patientId,
      row.model,
      JSON.stringify(row.embedding),
    ]
  );
  return result.rowCount === 1;
}

export async function listMissing(db: Db, model: string, limit: number) {
  const result = await db.query<NoteToEmbed>(
    `SELECT n.id AS observation_id, n.revision_id, n.current_text AS text,
            n.language
     FROM (${SELECT_OBSERVATION}) n
     WHERE NOT EXISTS (
       SELECT 1 FROM note_embeddings e
       WHERE e.observation_id = n.id AND e.model = $1
         AND e.revision_id IS NOT DISTINCT FROM n.revision_id
     )
     ORDER BY n.created_at DESC, n.id
     LIMIT $2`,
    [model, limit]
  );
  return result.rows;
}

/** Closest first. Notes whose current version has no vector are left out. */
export async function searchSimilar(
  db: Db,
  patientId: string,
  model: string,
  embedding: number[],
  page: Page
) {
  const result = await db.query<SimilarNote>(
    `SELECT n.*,
            e.embedding OPERATOR(public.<=>) $3::public.vector AS distance
     FROM (${SELECT_OBSERVATION} WHERE o.patient_id = $1) n
     JOIN note_embeddings e
       ON e.patient_id = $1 AND e.model = $2 AND e.observation_id = n.id
      AND e.revision_id IS NOT DISTINCT FROM n.revision_id
     ORDER BY distance, n.id
     LIMIT $4 OFFSET $5`,
    [patientId, model, JSON.stringify(embedding), page.limit, page.offset]
  );
  return result.rows;
}
