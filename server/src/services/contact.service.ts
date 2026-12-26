import { pool } from "../db/pool.js";
import { withTransaction } from "../db/transaction.js";
import { recordAudit } from "../repositories/audit.repository.js";
import * as contacts from "../repositories/contact.repository.js";
import { lockPatient } from "../repositories/patient.repository.js";
import { cancelLinks } from "../repositories/visitor-check.repository.js";
import type { AuthUser } from "../types/auth.js";

export const getContact = async (patientId: string) =>
  (await contacts.findContact(pool, patientId)) ?? null;

export async function setContact(
  user: AuthUser,
  patientId: string,
  input: contacts.ContactFields
) {
  return withTransaction(async (db) => {
    await lockPatient(db, patientId);
    const before = await contacts.findContact(db, patientId);
    const contact = await contacts.saveContact(db, patientId, user.id, input);
    await cancelLinks(db, patientId);
    // Whoever holds this address can approve visitors, so both are recorded.
    await recordAudit(db, {
      actorId: user.id,
      patientId,
      action: "contact.updated",
      entityType: "patient_contact",
      entityId: patientId,
      ...(before && {
        oldValues: {
          full_name: before.full_name,
          relationship: before.relationship,
          email: before.email,
          phone: before.phone,
        },
      }),
      newValues: input,
    });
    return contact;
  });
}
