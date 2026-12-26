import { pool } from "../db/pool.js";
import { withTransaction } from "../db/transaction.js";
import { HttpError } from "../errors.js";
import { recordAudit } from "../repositories/audit.repository.js";
import { insertJob } from "../repositories/job.repository.js";
import * as observations from "../repositories/observation.repository.js";
import type { AuthUser } from "../types/auth.js";
import type { Page, Period } from "../validation.js";

const notFound = () => new HttpError(404, "Observation not found");

export const listObservations = (
  patientId: string,
  page: Page,
  period?: Period
) => observations.listObservations(pool, patientId, page, period);

export async function getObservation(patientId: string, observationId: string) {
  const observation = await observations.findObservation(
    pool,
    patientId,
    observationId
  );
  if (!observation) throw notFound();

  return {
    ...observation,
    revisions: await observations.listRevisions(pool, observationId),
  };
}

export async function createObservation(
  user: AuthUser,
  patientId: string,
  note: observations.NewObservation
) {
  return withTransaction(async (db) => {
    const created = await observations.insertObservation(
      db,
      patientId,
      user.id,
      note
    );
    const find = async () =>
      (await observations.findByClientNoteId(
        db,
        user.id,
        note.client_note_id
      ))!;
    const observation = await find();

    // Never report success for a retry whose content was not the one saved.
    if (
      observation.patient_id !== patientId ||
      observation.raw_transcript !== note.raw_transcript
    ) {
      throw new HttpError(409, "Note ID already used");
    }

    if (created) {
      await insertJob(db, observation.id);
      await recordAudit(db, {
        actorId: user.id,
        patientId,
        action: "observation.created",
        entityType: "observation",
        entityId: observation.id,
        newValues: { capture_type: note.capture_type },
      });
    }
    // Read again: the first read came before the job was queued.
    return { created, observation: created ? await find() : observation };
  });
}

export async function reviseObservation(
  user: AuthUser,
  patientId: string,
  observationId: string,
  input: { revised_text: string; edit_reason?: string | undefined }
) {
  return withTransaction(async (db) => {
    await observations.lockObservation(db, observationId);
    const observation = await observations.findObservation(
      db,
      patientId,
      observationId
    );
    if (!observation) throw notFound();

    if (observation.current_text === input.revised_text) {
      throw new HttpError(409, "Text matches the current version");
    }

    const revision = await observations.insertRevision(db, {
      observationId,
      editedBy: user.id,
      text: input.revised_text,
      number: observation.revision_number + 1,
      reason: input.edit_reason,
    });
    await insertJob(db, observationId, revision.id);
    await recordAudit(db, {
      actorId: user.id,
      patientId,
      action: "observation.revised",
      entityType: "observation_revision",
      entityId: revision.id,
      newValues: {
        observation_id: observationId,
        revision_number: revision.revision_number,
      },
    });
    return revision;
  });
}
