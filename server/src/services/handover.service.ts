import { isDeepStrictEqual } from "node:util";
import { pool } from "../db/pool.js";
import { withTransaction, type Db } from "../db/transaction.js";
import { HttpError } from "../errors.js";
import { isAssigned } from "../repositories/assignment.repository.js";
import { recordAudit } from "../repositories/audit.repository.js";
import * as handovers from "../repositories/handover.repository.js";
import { isActiveNurse } from "../repositories/nurse.repository.js";
import { countForPatient } from "../repositories/observation.repository.js";
import type { AuthUser } from "../types/auth.js";
import type { Page } from "../validation.js";

export const listHandovers = (patientId: string, page: Page) =>
  handovers.listHandovers(pool, patientId, page);

export async function getHandover(
  patientId: string,
  handoverId: string,
  db: Db = pool
) {
  const handover = await handovers.findHandover(db, patientId, handoverId);
  if (!handover) throw new HttpError(404, "Handover not found");
  return handover;
}

const audit = (
  db: Db,
  actorId: string | null,
  patientId: string,
  handoverId: string,
  status: "created" | "confirmed" | "acknowledged",
  newValues: object
) =>
  recordAudit(db, {
    actorId,
    patientId,
    action: `handover.${status}`,
    entityType: "handover",
    entityId: handoverId,
    newValues,
  });

export async function requireIncomingNurse(
  db: Db,
  patientId: string,
  outgoingNurseId: string,
  incoming: string | undefined
): Promise<void> {
  if (
    incoming &&
    (incoming === outgoingNurseId ||
      !(await isActiveNurse(db, incoming)) ||
      !(await isAssigned(db, patientId, incoming)))
  ) {
    throw new HttpError(
      400,
      "Incoming nurse must be another nurse assigned to this patient"
    );
  }
}

/** Stores a draft written by the nurse or, with a null actor, by automation. */
export async function saveDraft(
  db: Db,
  patientId: string,
  outgoingNurseId: string,
  input: handovers.NewHandover,
  author: { actorId: string | null; generator?: string }
): Promise<{ created: boolean; handover: handovers.Handover }> {
  const sources = [...new Set(input.source_observation_ids)].sort();
  await requireIncomingNurse(
    db,
    patientId,
    outgoingNurseId,
    input.incoming_nurse_id
  );
  if ((await countForPatient(db, patientId, sources)) !== sources.length) {
    throw new HttpError(400, "Source observations must belong to this patient");
  }

  const id = await handovers.insertHandover(db, patientId, outgoingNurseId, {
    ...input,
    source_observation_ids: sources,
  });

  if (!id) {
    const saved = (await handovers.findByGenerationId(
      db,
      input.generation_id!
    ))!;
    if (
      saved.patient_id !== patientId ||
      saved.outgoing_nurse_id !== outgoingNurseId ||
      saved.summary !== input.summary ||
      saved.source_observation_ids.join() !== sources.join() ||
      !isDeepStrictEqual(saved.items, input.items ?? [])
    ) {
      throw new HttpError(409, "Generation ID already used");
    }
    return { created: false, handover: saved };
  }

  await audit(db, author.actorId, patientId, id, "created", {
    status: "draft",
    source_observation_ids: sources,
    generator: author.generator,
  });
  return { created: true, handover: await getHandover(patientId, id, db) };
}

export async function createHandover(
  user: AuthUser,
  patientId: string,
  input: handovers.NewHandover
) {
  if (user.role !== "nurse") {
    throw new HttpError(403, "Only nurses can hand over a shift");
  }

  const { handover } = await withTransaction((db) =>
    saveDraft(db, patientId, user.id, input, { actorId: user.id })
  );
  return handover;
}

export async function confirmHandover(
  user: AuthUser,
  patientId: string,
  handoverId: string
) {
  return withTransaction(async (db) => {
    await handovers.lockHandover(db, handoverId);
    const handover = await getHandover(patientId, handoverId, db);

    if (handover.outgoing_nurse_id !== user.id) {
      throw new HttpError(403, "Only the outgoing nurse can confirm");
    }
    if (handover.status !== "draft") {
      throw new HttpError(409, `Handover is already ${handover.status}`);
    }

    await handovers.confirmHandover(db, handoverId);
    await audit(db, user.id, patientId, handoverId, "confirmed", {
      status: "confirmed",
    });
    return getHandover(patientId, handoverId, db);
  });
}

export async function acknowledgeHandover(
  user: AuthUser,
  patientId: string,
  handoverId: string
) {
  return withTransaction(async (db) => {
    await handovers.lockHandover(db, handoverId);
    const handover = await getHandover(patientId, handoverId, db);

    // With no named incoming nurse, any other assigned nurse may take over.
    const allowed = handover.incoming_nurse_id
      ? handover.incoming_nurse_id === user.id
      : user.role === "nurse" && handover.outgoing_nurse_id !== user.id;

    if (!allowed) {
      throw new HttpError(403, "Only the incoming nurse can acknowledge");
    }
    if (handover.status !== "confirmed") {
      throw new HttpError(
        409,
        handover.status === "draft"
          ? "Handover is not confirmed yet"
          : "Handover is already acknowledged"
      );
    }

    await handovers.acknowledgeHandover(db, handoverId, user.id);
    await audit(db, user.id, patientId, handoverId, "acknowledged", {
      status: "acknowledged",
      incoming_nurse_id: user.id,
    });
    return getHandover(patientId, handoverId, db);
  });
}
