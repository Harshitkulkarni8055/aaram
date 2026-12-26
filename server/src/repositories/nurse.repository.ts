import type { Db } from "../db/transaction.js";
import type { Page } from "../validation.js";

export async function listActiveNurses(db: Db, page: Page) {
  const result = await db.query(
    `SELECT id, full_name, email
     FROM users
     WHERE role = 'nurse' AND is_active = TRUE
     ORDER BY full_name, id
     LIMIT $1 OFFSET $2`,
    [page.limit, page.offset]
  );
  return result.rows;
}

export async function isActiveNurse(db: Db, userId: string): Promise<boolean> {
  const result = await db.query(
    `SELECT 1 FROM users
     WHERE id = $1 AND role = 'nurse' AND is_active = TRUE`,
    [userId]
  );
  return result.rows.length > 0;
}
