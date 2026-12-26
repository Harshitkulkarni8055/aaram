import type { Db } from "../db/transaction.js";

interface AuditEntry {
  /** Null for changes made by automation. */
  actorId: string | null;
  patientId: string;
  action: string;
  entityType: string;
  entityId: string;
  oldValues?: object;
  newValues?: object;
}

export async function recordAudit(db: Db, entry: AuditEntry): Promise<void> {
  await db.query(
    `INSERT INTO audit_logs
       (actor_id, patient_id, action, entity_type, entity_id,
        old_values, new_values)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      entry.actorId,
      entry.patientId,
      entry.action,
      entry.entityType,
      entry.entityId,
      entry.oldValues,
      entry.newValues,
    ]
  );
}
