import type { Db } from "../db/transaction.js";
import type { Page } from "../validation.js";

export interface NewVisitor {
  full_name: string;
  relationship?: string | undefined;
  visit_purpose?: string | undefined;
  caption?: string | undefined;
  photo_ref?: string | undefined;
  voice_message_ref?: string | undefined;
  consent_given: boolean;
  visited_at?: string | undefined;
}

const COLUMNS = `id, patient_id, recorded_by,
  (SELECT u.full_name FROM users u WHERE u.id = recorded_by)
    AS recorded_by_name,
  full_name, relationship,
  visit_purpose, caption, photo_ref, voice_message_ref,
  consent_given, consent_at, visited_at, created_at,
  check_status, check_method, check_contact_name,
  (SELECT u.full_name FROM users u WHERE u.id = checked_by) AS checked_by_name,
  checked_at, check_email_sent_at, check_expires_at`;

export async function findVisitor(db: Db, visitorId: string) {
  const result = await db.query<{ id: string }>(
    `SELECT ${COLUMNS} FROM visitors WHERE id = $1`,
    [visitorId]
  );
  return result.rows[0]!;
}

export async function listVisitors(db: Db, patientId: string, page: Page) {
  const result = await db.query(
    `SELECT ${COLUMNS} FROM visitors
     WHERE patient_id = $1
     ORDER BY visited_at DESC, id DESC
     LIMIT $2 OFFSET $3`,
    [patientId, page.limit, page.offset]
  );
  return result.rows;
}

export async function insertVisitor(
  db: Db,
  patientId: string,
  recordedBy: string,
  visitor: NewVisitor
): Promise<{ id: string }> {
  const result = await db.query<{ id: string }>(
    `INSERT INTO visitors
       (patient_id, recorded_by, full_name, relationship, visit_purpose,
        caption, photo_ref, voice_message_ref, consent_given, consent_at,
        visited_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::boolean,
             CASE WHEN $9::boolean THEN NOW() END,
             COALESCE($10::timestamptz, NOW()))
     RETURNING ${COLUMNS}`,
    [
      patientId,
      recordedBy,
      visitor.full_name,
      visitor.relationship,
      visitor.visit_purpose,
      visitor.caption,
      visitor.photo_ref,
      visitor.voice_message_ref,
      visitor.consent_given,
      visitor.visited_at,
    ]
  );
  return result.rows[0]!;
}
