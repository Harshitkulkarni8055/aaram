import type { Db } from "../db/transaction.js";

/** Identifies one claim of a job; the token changes on every claim. */
export interface JobLease {
  job_id: string;
  lease_token: string;
}

export interface ClaimedJob extends JobLease {
  lease_expires_at: Date;
  attempt: number;
  max_attempts: number;
  patient_id: string;
  observation_id: string;
  /** Null when the text is the original note. */
  revision_id: string | null;
  text: string;
  language: string;
  observed_at: Date;
}

export async function insertJob(
  db: Db,
  observationId: string,
  revisionId?: string
): Promise<void> {
  await db.query(
    `INSERT INTO processing_jobs (observation_id, revision_id)
     VALUES ($1, $2)
     ON CONFLICT (observation_id, revision_id, job_type) DO NOTHING`,
    [observationId, revisionId]
  );
}

/** Fails jobs whose worker disappeared during the last allowed attempt. */
export async function failExhaustedJobs(db: Db): Promise<void> {
  await db.query(
    `UPDATE processing_jobs
     SET status = 'failed', lease_token = NULL, lease_expires_at = NULL,
         error_message = 'Worker did not finish before the lease expired'
     WHERE id IN (
       SELECT id FROM processing_jobs
       WHERE status = 'processing' AND lease_expires_at <= NOW()
         AND attempts >= max_attempts
       FOR UPDATE SKIP LOCKED
     )`
  );
}

export async function claimJobs(db: Db, limit: number): Promise<ClaimedJob[]> {
  const result = await db.query<ClaimedJob>(
    `WITH claimed AS (
       UPDATE processing_jobs
       SET status = 'processing', attempts = attempts + 1,
           started_at = NOW(), lease_token = gen_random_uuid(),
           lease_expires_at = NOW() + INTERVAL '10 minutes'
       WHERE id IN (
         SELECT id FROM processing_jobs
         WHERE job_type = 'structure_note'
           AND attempts < max_attempts
           AND (
             (status = 'pending' AND available_at <= NOW())
             OR (status = 'processing' AND lease_expires_at <= NOW())
           )
         ORDER BY available_at, id
         LIMIT $1
         FOR UPDATE SKIP LOCKED
       )
       RETURNING *
     )
     SELECT c.id AS job_id, c.lease_token, c.lease_expires_at,
            c.attempts AS attempt, c.max_attempts,
            o.patient_id, c.observation_id, c.revision_id,
            COALESCE(r.revised_text, o.raw_transcript) AS text,
            o.language, o.observed_at
     FROM claimed c
     JOIN observations o ON o.id = c.observation_id
     LEFT JOIN observation_revisions r ON r.id = c.revision_id`,
    [limit]
  );
  return result.rows;
}

/** Locks the job, or returns undefined if this claim no longer holds it. */
export async function lockLeasedJob(db: Db, lease: JobLease) {
  const result = await db.query<{
    patient_id: string;
    observation_id: string;
    revision_id: string | null;
  }>(
    `SELECT o.patient_id, j.observation_id, j.revision_id
     FROM processing_jobs j
     JOIN observations o ON o.id = j.observation_id
     WHERE j.id = $1 AND j.lease_token = $2 AND j.status = 'processing'
     FOR UPDATE OF j`,
    [lease.job_id, lease.lease_token]
  );
  return result.rows[0];
}

export async function markCompleted(db: Db, jobId: string): Promise<void> {
  await db.query(
    `UPDATE processing_jobs
     SET status = 'completed', completed_at = NOW(), error_message = NULL,
         lease_token = NULL, lease_expires_at = NULL
     WHERE id = $1`,
    [jobId]
  );
}

/** Returns the new status, or undefined if this claim no longer holds the job. */
export async function recordFailure(
  db: Db,
  lease: JobLease,
  message: string,
  retryable: boolean
): Promise<"pending" | "failed" | undefined> {
  const result = await db.query<{ status: "pending" | "failed" }>(
    `UPDATE processing_jobs
     SET status = CASE WHEN $4 AND attempts < max_attempts
           THEN 'pending' ELSE 'failed' END,
         available_at = NOW()
           + INTERVAL '30 seconds' * LEAST(120, POWER(8, attempts - 1)),
         error_message = $3, lease_token = NULL, lease_expires_at = NULL
     WHERE id = $1 AND lease_token = $2 AND status = 'processing'
     RETURNING status`,
    [lease.job_id, lease.lease_token, message, retryable]
  );
  return result.rows[0]?.status;
}

export async function requeueFailedJobs(db: Db): Promise<number> {
  const result = await db.query(
    `UPDATE processing_jobs
     SET status = 'pending', attempts = 0, available_at = NOW()
     WHERE status = 'failed'`
  );
  return result.rowCount ?? 0;
}

export async function requeueFailedJob(
  db: Db,
  jobId: string
): Promise<boolean> {
  const result = await db.query(
    `UPDATE processing_jobs
     SET status = 'pending', attempts = 0, available_at = NOW()
     WHERE id = $1 AND status = 'failed'`,
    [jobId]
  );
  return result.rowCount === 1;
}
