import type { Db } from "../db/transaction.js";
import type { Page, Period } from "../validation.js";
import { noteInPeriod } from "./observation.repository.js";

export const CARD_FIELD_STATUSES = [
  "pending",
  "confirmed",
  "rejected",
  "superseded",
] as const;

export type CardFieldStatus = (typeof CARD_FIELD_STATUSES)[number];

export interface CardField {
  id: string;
  field_type: string;
  field_key: string;
  field_value: string;
  status: CardFieldStatus;
}

export interface ListedCardField extends CardField {
  patient_id: string;
  source_observation_id: string;
  source_revision_id: string | null;
  source_excerpt: string | null;
  /** False if the note was corrected after the fact was drawn from it. */
  source_is_current: boolean;
  conflicting_field: {
    id: string;
    field_type: string;
    field_value: string;
  } | null;
}

const COLUMNS = `f.id, f.patient_id, f.source_observation_id,
  f.source_revision_id, f.processing_job_id, f.field_type, f.field_key, f.field_value,
  f.source_excerpt, f.status, f.confirmed_by,
  (SELECT u.full_name FROM users u WHERE u.id = f.confirmed_by)
    AS confirmed_by_name,
  f.confirmed_at,
  f.created_at, f.updated_at`;

/**
 * The confirmed fact that fact f disagrees with: same type and key, or, for a
 * food or drink, the same key where one is liked and the other avoided.
 */
const RIVAL = `
  SELECT c.* FROM card_fields c
  WHERE c.patient_id = f.patient_id AND c.status = 'confirmed'
    AND LOWER(c.field_key) = LOWER(f.field_key)
    AND (c.field_type = f.field_type OR (
      f.field_key ~* '^(food|drink)_'
      AND c.field_type IN ('preference', 'avoid')
      AND f.field_type IN ('preference', 'avoid')
    ))
  ORDER BY c.field_type = f.field_type DESC
  LIMIT 1`;

export async function listCardFields(
  db: Db,
  patientId: string,
  status: CardFieldStatus,
  page: Page,
  period?: Period
) {
  const result = await db.query<ListedCardField>(
    `SELECT ${COLUMNS},
            f.source_revision_id IS NOT DISTINCT FROM (
              SELECT r.id FROM observation_revisions r
              WHERE r.observation_id = f.source_observation_id
              ORDER BY r.revision_number DESC
              LIMIT 1
            ) AS source_is_current,
            CASE WHEN c.id IS NOT NULL THEN json_build_object(
              'id', c.id, 'field_type', c.field_type,
              'field_value', c.field_value
            ) END AS conflicting_field
     FROM card_fields f
     LEFT JOIN LATERAL (${RIVAL}) c ON f.status = 'pending'
     WHERE f.patient_id = $1 AND f.status = $2
       AND EXISTS (
         SELECT 1 FROM observations o
         WHERE o.id = f.source_observation_id
           AND ${noteInPeriod("$5", "$6")}
       )
     ORDER BY f.field_type, f.field_key, f.created_at, f.id
     LIMIT $3 OFFSET $4`,
    [
      patientId,
      status,
      page.limit,
      page.offset,
      period?.period_start,
      period?.period_end,
    ]
  );
  return result.rows;
}

export async function findCardField(
  db: Db,
  patientId: string,
  fieldId: string
): Promise<CardField | undefined> {
  const result = await db.query<CardField>(
    `SELECT ${COLUMNS} FROM card_fields f
     WHERE f.id = $1 AND f.patient_id = $2
     FOR UPDATE`,
    [fieldId, patientId]
  );
  return result.rows[0];
}

/** Lock the patient first. */
export async function findConfirmedRival(
  db: Db,
  fieldId: string
): Promise<CardField | undefined> {
  const result = await db.query<CardField>(
    `SELECT c.* FROM card_fields f
     CROSS JOIN LATERAL (${RIVAL}) c
     WHERE f.id = $1`,
    [fieldId]
  );
  return result.rows[0];
}

/** Retires unreviewed facts drawn from other versions of the note. */
export async function supersedeOutdatedCandidates(
  db: Db,
  observationId: string,
  revisionId: string | null
): Promise<CardField[]> {
  const result = await db.query<CardField>(
    `UPDATE card_fields f
     SET status = 'superseded', updated_at = NOW()
     WHERE f.source_observation_id = $1 AND f.status = 'pending'
       AND f.source_revision_id IS DISTINCT FROM $2::uuid
     RETURNING ${COLUMNS}`,
    [observationId, revisionId]
  );
  return result.rows;
}

/**
 * Adds a pending fact unless the same one is pending, confirmed, or was
 * rejected from the same note. Lock the patient first.
 */
export async function insertCandidate(
  db: Db,
  candidate: {
    patient_id: string;
    source_observation_id: string;
    source_revision_id: string | null;
    processing_job_id: string;
    field_type: string;
    field_key: string;
    field_value: string;
    source_excerpt: string;
  }
): Promise<CardField | undefined> {
  const result = await db.query<CardField>(
    `INSERT INTO card_fields AS f
       (patient_id, source_observation_id, source_revision_id,
        processing_job_id, field_type, field_key, field_value, source_excerpt)
     SELECT $1::uuid, $2::uuid, $3::uuid, $4::uuid,
            $5::text, $6::text, $7::text, $8::text
     WHERE NOT EXISTS (
       SELECT 1 FROM card_fields e
       WHERE e.patient_id = $1::uuid AND e.field_type = $5::text
         AND LOWER(e.field_key) = LOWER($6::text)
         AND LOWER(e.field_value) = LOWER($7::text)
         AND (
           e.status IN ('pending', 'confirmed')
           OR (e.status = 'rejected' AND e.source_observation_id = $2::uuid)
         )
     )
     RETURNING ${COLUMNS}`,
    [
      candidate.patient_id,
      candidate.source_observation_id,
      candidate.source_revision_id,
      candidate.processing_job_id,
      candidate.field_type,
      candidate.field_key,
      candidate.field_value,
      candidate.source_excerpt,
    ]
  );
  return result.rows[0];
}

export async function setCardFieldStatus(
  db: Db,
  fieldId: string,
  status: CardFieldStatus,
  confirmedBy?: string
): Promise<CardField> {
  const result = await db.query<CardField>(
    `UPDATE card_fields f
     SET status = $2,
         confirmed_by = COALESCE($3::uuid, f.confirmed_by),
         confirmed_at = CASE WHEN $3::uuid IS NULL
           THEN f.confirmed_at ELSE NOW() END,
         updated_at = NOW()
     WHERE f.id = $1
     RETURNING ${COLUMNS}`,
    [fieldId, status, confirmedBy]
  );
  return result.rows[0]!;
}
