import { pool } from "../db/pool.js";
import { withTransaction, type Db } from "../db/transaction.js";
import { HttpError } from "../errors.js";
import { recordAudit } from "../repositories/audit.repository.js";
import * as cardFields from "../repositories/card-field.repository.js";
import { lockPatient } from "../repositories/patient.repository.js";
import type { AuthUser } from "../types/auth.js";
import type { Page, Period } from "../validation.js";

export const listCardFields = (
  patientId: string,
  status: cardFields.CardFieldStatus,
  page: Page,
  period?: Period
) => cardFields.listCardFields(pool, patientId, status, page, period);

async function findPending(db: Db, patientId: string, fieldId: string) {
  const field = await cardFields.findCardField(db, patientId, fieldId);

  if (!field) {
    throw new HttpError(404, "Card field not found");
  }
  if (field.status !== "pending") {
    throw new HttpError(409, `Card field is already ${field.status}`);
  }
  return field;
}

const auditStatus = (
  db: Db,
  user: AuthUser,
  patientId: string,
  field: cardFields.CardField,
  status: cardFields.CardFieldStatus,
  extra: object = {}
) =>
  recordAudit(db, {
    actorId: user.id,
    patientId,
    action: `card_field.${status}`,
    entityType: "card_field",
    entityId: field.id,
    oldValues: { status: field.status },
    newValues: { status, field_value: field.field_value, ...extra },
  });

export async function confirmCardField(
  user: AuthUser,
  patientId: string,
  fieldId: string,
  supersedes?: string
) {
  return withTransaction(async (db) => {
    // Rival candidates may be confirmed at the same moment.
    await lockPatient(db, patientId);
    const field = await findPending(db, patientId, fieldId);
    const rival = await cardFields.findConfirmedRival(db, field.id);

    if (rival?.id !== supersedes) {
      throw new HttpError(
        409,
        rival
          ? "Conflicts with a confirmed fact; name it in supersedes to replace it"
          : "The fact named in supersedes is not the one being replaced",
        rival && {
          conflicting_field: {
            id: rival.id,
            field_type: rival.field_type,
            field_value: rival.field_value,
          },
        }
      );
    }

    if (rival) {
      await cardFields.setCardFieldStatus(db, rival.id, "superseded");
      await auditStatus(db, user, patientId, rival, "superseded", {
        superseded_by: field.id,
      });
    }

    const confirmed = await cardFields.setCardFieldStatus(
      db,
      field.id,
      "confirmed",
      user.id
    );
    await auditStatus(db, user, patientId, field, "confirmed");
    return confirmed;
  });
}

export async function rejectCardField(
  user: AuthUser,
  patientId: string,
  fieldId: string
) {
  return withTransaction(async (db) => {
    const field = await findPending(db, patientId, fieldId);
    const rejected = await cardFields.setCardFieldStatus(
      db,
      field.id,
      "rejected"
    );
    await auditStatus(db, user, patientId, field, "rejected");
    return rejected;
  });
}
