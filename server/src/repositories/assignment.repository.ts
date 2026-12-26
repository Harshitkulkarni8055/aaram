import type { Db } from "../db/transaction.js";

interface Assignment {
  id: string;
  patient_id: string;
  nurse_id: string;
  nurse_name: string;
  assigned_at: Date;
  ended_at: Date | null;
}

const COLUMNS = `id, patient_id, nurse_id,
  (SELECT u.full_name FROM users u WHERE u.id = nurse_id) AS nurse_name,
  assigned_at, ended_at`;

export async function listActiveAssignments(db: Db, patientId: string) {
  const result = await db.query<Assignment>(
    `SELECT ${COLUMNS}
     FROM patient_assignments
     WHERE patient_id = $1 AND ended_at IS NULL
     ORDER BY nurse_name, id`,
    [patientId]
  );
  return result.rows;
}

export async function isAssigned(
  db: Db,
  patientId: string,
  nurseId: string
): Promise<boolean> {
  const result = await db.query(
    `SELECT 1 FROM patient_assignments
     WHERE patient_id = $1 AND nurse_id = $2
       AND ended_at IS NULL AND assigned_at <= NOW()`,
    [patientId, nurseId]
  );
  return result.rows.length > 0;
}

/** Returns undefined if the nurse is already assigned. */
export async function insertAssignment(
  db: Db,
  patientId: string,
  nurseId: string
): Promise<Assignment | undefined> {
  const result = await db.query<Assignment>(
    `INSERT INTO patient_assignments (patient_id, nurse_id)
     VALUES ($1, $2)
     ON CONFLICT (patient_id, nurse_id) WHERE ended_at IS NULL DO NOTHING
     RETURNING ${COLUMNS}`,
    [patientId, nurseId]
  );
  return result.rows[0];
}

/** Returns undefined if this patient has no such active assignment. */
export async function endAssignment(
  db: Db,
  patientId: string,
  assignmentId: string
): Promise<Assignment | undefined> {
  const result = await db.query<Assignment>(
    `UPDATE patient_assignments
     SET ended_at = GREATEST(NOW(), assigned_at)
     WHERE id = $1 AND patient_id = $2 AND ended_at IS NULL
     RETURNING ${COLUMNS}`,
    [assignmentId, patientId]
  );
  return result.rows[0];
}
