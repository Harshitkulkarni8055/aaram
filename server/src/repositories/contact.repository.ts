import type { Db } from "../db/transaction.js";

export interface ContactFields {
  full_name: string;
  relationship: string;
  email: string;
  phone: string;
}

export interface Contact extends ContactFields {
  patient_id: string;
  updated_at: Date;
}

const COLUMNS =
  "patient_id, full_name, relationship, email, phone, updated_at";

export async function findContact(
  db: Db,
  patientId: string
): Promise<Contact | undefined> {
  const result = await db.query<Contact>(
    `SELECT ${COLUMNS} FROM patient_contacts WHERE patient_id = $1`,
    [patientId]
  );
  return result.rows[0];
}

export async function saveContact(
  db: Db,
  patientId: string,
  updatedBy: string,
  contact: ContactFields
): Promise<Contact> {
  const result = await db.query<Contact>(
    `INSERT INTO patient_contacts
       (patient_id, full_name, relationship, email, phone, updated_by)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (patient_id) DO UPDATE SET
       full_name = EXCLUDED.full_name, relationship = EXCLUDED.relationship,
       email = EXCLUDED.email, phone = EXCLUDED.phone,
       updated_by = EXCLUDED.updated_by, updated_at = NOW()
     RETURNING ${COLUMNS}`,
    [
      patientId,
      contact.full_name,
      contact.relationship,
      contact.email,
      contact.phone,
      updatedBy,
    ]
  );
  return result.rows[0]!;
}
