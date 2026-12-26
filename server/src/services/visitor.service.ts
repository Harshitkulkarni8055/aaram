import { pool } from "../db/pool.js";
import { withTransaction } from "../db/transaction.js";
import { recordAudit } from "../repositories/audit.repository.js";
import { findContact } from "../repositories/contact.repository.js";
import { lockPatient } from "../repositories/patient.repository.js";
import * as visitors from "../repositories/visitor.repository.js";
import type { AuthUser } from "../types/auth.js";
import type { Page } from "../validation.js";
import { getPatient } from "./patient.service.js";
import { askContact, prepareCheck } from "./visitor-check.service.js";

export const listVisitors = (patientId: string, page: Page) =>
  visitors.listVisitors(pool, patientId, page);

/** Also asks the first contact, if there is one, whether they know the visitor. */
export async function createVisitor(
  user: AuthUser,
  patientId: string,
  input: visitors.NewVisitor
) {
  const { id, request } = await withTransaction(async (db) => {
    // Before reading the contact, so a change of contact cannot miss a link made at the same moment.
    await lockPatient(db, patientId);
    const visitor = await visitors.insertVisitor(db, patientId, user.id, input);
    await recordAudit(db, {
      actorId: user.id,
      patientId,
      action: "visitor.created",
      entityType: "visitor",
      entityId: visitor.id,
      newValues: { consent_given: input.consent_given },
    });
    const contact = await findContact(db, patientId);
    return {
      id: visitor.id,
      request: contact && (await prepareCheck(db, visitor.id, contact)),
    };
  });
  if (request) {
    const patient = await getPatient(patientId);
    await askContact(request, input, patient!.full_name);
  }
  return visitors.findVisitor(pool, id);
}
