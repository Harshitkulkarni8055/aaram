import type { Db } from "../db/transaction.js";

export type Answer = "approved" | "refused";

export interface OpenCheck {
  id: string;
  patient_id: string;
  patient_name: string;
  visitor_name: string;
  relationship: string | null;
}

/** Starts or restarts a check. An earlier link stops working. */
export async function startCheck(
  db: Db,
  visitorId: string,
  contactName: string,
  tokenHash: string
): Promise<void> {
  await db.query(
    `UPDATE visitors SET check_status = 'waiting', check_contact_name = $2,
       check_token_hash = $3, check_expires_at = NOW() + INTERVAL '24 hours',
       check_email_sent_at = NULL
     WHERE id = $1`,
    [visitorId, contactName, tokenHash]
  );
}

/** Only if this link is still the current one. */
export async function markEmailSent(db: Db, tokenHash: string): Promise<void> {
  await db.query(
    "UPDATE visitors SET check_email_sent_at = NOW() WHERE check_token_hash = $1",
    [tokenHash]
  );
}

/** Links sent to an earlier contact must not work for the new one. */
export async function cancelLinks(db: Db, patientId: string): Promise<void> {
  await db.query(
    `UPDATE visitors SET check_token_hash = NULL, check_expires_at = NULL,
       check_email_sent_at = NULL
     WHERE patient_id = $1 AND check_status = 'waiting'`,
    [patientId]
  );
}

export async function lockVisitor(db: Db, patientId: string, visitorId: string) {
  const result = await db.query<{
    full_name: string;
    relationship: string | null;
    check_status: string;
    just_sent: boolean;
  }>(
    `SELECT full_name, relationship, check_status,
       -- The second part covers an email that is still being sent.
       COALESCE(check_email_sent_at > NOW() - INTERVAL '1 minute', FALSE)
         OR COALESCE(check_expires_at > NOW() + INTERVAL '23 hours 59 minutes 45 seconds'
           AND check_email_sent_at IS NULL, FALSE) AS just_sent
     FROM visitors WHERE id = $1 AND patient_id = $2 FOR UPDATE`,
    [visitorId, patientId]
  );
  return result.rows[0];
}

/** The visitor a link asks about, while the link can still be answered. */
export async function findOpenCheck(
  db: Db,
  tokenHash: string
): Promise<OpenCheck | undefined> {
  const result = await db.query<OpenCheck>(
    `SELECT v.id, v.patient_id, p.full_name AS patient_name,
       v.full_name AS visitor_name, v.relationship
     FROM visitors v JOIN patients p ON p.id = v.patient_id
     WHERE v.check_token_hash = $1 AND v.check_expires_at > NOW()
       AND v.check_status = 'waiting' AND p.is_active`,
    [tokenHash]
  );
  return result.rows[0];
}

/** Returns false if the link was used or replaced a moment ago. */
export async function answerByEmail(
  db: Db,
  tokenHash: string,
  answer: Answer
): Promise<boolean> {
  const result = await db.query(
    `UPDATE visitors SET check_status = $2, check_method = 'email',
       checked_at = NOW(), check_token_hash = NULL, check_expires_at = NULL
     WHERE check_token_hash = $1 AND check_status = 'waiting'
       AND check_expires_at > NOW()`,
    [tokenHash, answer]
  );
  return result.rowCount === 1;
}

export async function answerByPhone(
  db: Db,
  visitorId: string,
  nurseId: string,
  contactName: string,
  answer: Answer
): Promise<void> {
  await db.query(
    `UPDATE visitors SET check_status = $2, check_method = 'phone',
       check_contact_name = $3, checked_by = $4, checked_at = NOW(),
       check_token_hash = NULL, check_expires_at = NULL
     WHERE id = $1`,
    [visitorId, answer, contactName, nurseId]
  );
}
