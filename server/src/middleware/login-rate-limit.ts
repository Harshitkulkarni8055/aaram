import { pool } from "../db/pool.js";

const MAX_PER_ACCOUNT = 5;
const MAX_PER_IP = 100;

async function consume(key: string, max: number): Promise<number> {
  // One statement, so concurrent attempts cannot slip past the limit.
  const result = await pool.query<{ count: number; wait: number }>(
    `INSERT INTO login_attempts AS a (key, count, reset_at)
     VALUES ($1, 1, NOW() + INTERVAL '15 minutes')
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN a.reset_at <= NOW() THEN 1 ELSE a.count + 1 END,
       reset_at = CASE WHEN a.reset_at <= NOW()
         THEN EXCLUDED.reset_at ELSE a.reset_at END
     RETURNING count,
       GREATEST(1, CEIL(EXTRACT(EPOCH FROM reset_at - NOW())))::int AS wait`,
    [key]
  );
  const { count, wait } = result.rows[0]!;

  return count > max ? wait : 0;
}

// Including the IP stops an outsider from locking a nurse out of their account.
const accountKey = (ip: string, email: string) =>
  `${ip}|${email.toLowerCase()}`;

/** Counts an attempt; returns 0 if allowed, else seconds until retry. */
export async function consumeLoginAttempt(
  ip: string,
  email: string
): Promise<number> {
  return (
    (await consume(ip, MAX_PER_IP)) ||
    (await consume(accountKey(ip, email), MAX_PER_ACCOUNT))
  );
}

/** Resets an account's count and removes expired counters. */
export async function clearLoginAttempts(
  ip: string,
  email: string
): Promise<void> {
  await pool.query("DELETE FROM login_attempts WHERE key = $1", [
    accountKey(ip, email),
  ]);
  await pool.query(
    `DELETE FROM login_attempts WHERE key IN (
       SELECT key FROM login_attempts
       WHERE reset_at <= NOW()
       FOR UPDATE SKIP LOCKED
     )`
  );
}
