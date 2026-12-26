import type { Db } from "../db/transaction.js";
import { PATIENT_ACCESS_SQL } from "../middleware/patient-access.middleware.js";
import type { AuthUser } from "../types/auth.js";
import type { Page } from "../validation.js";

export interface PatientFields {
  patient_code: string;
  full_name: string;
  date_of_birth?: string | null | undefined;
  room_number?: string | null | undefined;
  preferred_language?: string | null | undefined;
  photo_ref?: string | null | undefined;
}

export interface Patient extends Required<PatientFields> {
  id: string;
  is_active: boolean;
}

// Cast the date: pg would parse it as local midnight and shift the day in JSON.
const COLUMNS = `p.id, p.patient_code, p.full_name,
  p.date_of_birth::text AS date_of_birth,
  p.room_number, p.preferred_language, p.photo_ref, p.is_active`;

export async function listPatients(
  db: Db,
  user: AuthUser,
  page: Page
): Promise<Patient[]> {
  const result = await db.query<Patient>(
    `SELECT ${COLUMNS}
     FROM patients p
     WHERE ${PATIENT_ACCESS_SQL}
     ORDER BY p.full_name, p.id
     LIMIT $3 OFFSET $4`,
    [user.role, user.id, page.limit, page.offset]
  );
  return result.rows;
}

export async function findPatient(
  db: Db,
  patientId: string
): Promise<Patient | undefined> {
  const result = await db.query<Patient>(
    `SELECT ${COLUMNS} FROM patients p WHERE p.id = $1`,
    [patientId]
  );
  return result.rows[0];
}

/** Serializes changes that depend on a patient's other records. */
export async function lockPatient(db: Db, patientId: string): Promise<void> {
  await db.query("SELECT 1 FROM patients WHERE id = $1 FOR NO KEY UPDATE", [
    patientId,
  ]);
}

export async function insertPatient(
  db: Db,
  patient: PatientFields
): Promise<Patient> {
  const result = await db.query<Patient>(
    `INSERT INTO patients AS p
       (patient_code, full_name, date_of_birth,
        room_number, preferred_language, photo_ref)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${COLUMNS}`,
    [
      patient.patient_code,
      patient.full_name,
      patient.date_of_birth,
      patient.room_number,
      patient.preferred_language,
      patient.photo_ref,
    ]
  );
  return result.rows[0]!;
}

export async function updatePatient(
  db: Db,
  patient: Patient
): Promise<Patient> {
  const result = await db.query<Patient>(
    `UPDATE patients p
     SET patient_code = $2, full_name = $3, date_of_birth = $4,
         room_number = $5, preferred_language = $6, photo_ref = $7,
         is_active = $8, updated_at = NOW()
     WHERE p.id = $1
     RETURNING ${COLUMNS}`,
    [
      patient.id,
      patient.patient_code,
      patient.full_name,
      patient.date_of_birth,
      patient.room_number,
      patient.preferred_language,
      patient.photo_ref,
      patient.is_active,
    ]
  );
  return result.rows[0]!;
}
