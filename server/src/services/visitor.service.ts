import { pool } from "../db/pool.js";
import { withTransaction } from "../db/transaction.js";
import { recordAudit } from "../repositories/audit.repository.js";
import * as visitors from "../repositories/visitor.repository.js";
import type { AuthUser } from "../types/auth.js";
import type { Page } from "../validation.js";

export const listVisitors = (patientId: string, page: Page) =>
  visitors.listVisitors(pool, patientId, page);

export async function createVisitor(
  user: AuthUser,
  patientId: string,
  input: visitors.NewVisitor
) {
  return withTransaction(async (db) => {
    const visitor = await visitors.insertVisitor(db, patientId, user.id, input);
    await recordAudit(db, {
      actorId: user.id,
      patientId,
      action: "visitor.created",
      entityType: "visitor",
      entityId: visitor.id,
      newValues: { consent_given: input.consent_given },
    });
    return visitor;
  });
}
