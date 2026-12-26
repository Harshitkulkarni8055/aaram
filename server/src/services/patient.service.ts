import { pool } from "../db/pool.js";
import { withTransaction } from "../db/transaction.js";
import { HttpError } from "../errors.js";
import * as assignments from "../repositories/assignment.repository.js";
import { recordAudit } from "../repositories/audit.repository.js";
import * as nurses from "../repositories/nurse.repository.js";
import * as patients from "../repositories/patient.repository.js";
import type { AuthUser } from "../types/auth.js";
import type { Page } from "../validation.js";

export const listPatients = (user: AuthUser, page: Page) =>
  patients.listPatients(pool, user, page);

export const getPatient = (patientId: string) =>
  patients.findPatient(pool, patientId);

export const listNurses = (page: Page) => nurses.listActiveNurses(pool, page);

export const listAssignments = (patientId: string) =>
  assignments.listActiveAssignments(pool, patientId);

function rethrowDuplicateCode(error: unknown): never {
  if (error instanceof Error && "code" in error && error.code === "23505") {
    throw new HttpError(409, "Patient code already in use");
  }
  throw error;
}

export async function createPatient(
  user: AuthUser,
  fields: patients.PatientFields
) {
  return withTransaction(async (db) => {
    const patient = await patients.insertPatient(db, fields);
    await recordAudit(db, {
      actorId: user.id,
      patientId: patient.id,
      action: "patient.created",
      entityType: "patient",
      entityId: patient.id,
      newValues: patient,
    });
    return patient;
  }).catch(rethrowDuplicateCode);
}

export async function updatePatient(
  user: AuthUser,
  patientId: string,
  changes: Partial<patients.Patient>
) {
  return withTransaction(async (db) => {
    await patients.lockPatient(db, patientId);
    const before = await patients.findPatient(db, patientId);

    if (!before) {
      throw new HttpError(404, "Patient not found or unavailable");
    }

    const after = await patients.updatePatient(db, { ...before, ...changes });
    const changed = (Object.keys(changes) as (keyof patients.Patient)[]).filter(
      (key) => before[key] !== after[key]
    );

    if (changed.length > 0) {
      const pick = (patient: patients.Patient) =>
        Object.fromEntries(changed.map((key) => [key, patient[key]]));
      await recordAudit(db, {
        actorId: user.id,
        patientId,
        action: "patient.updated",
        entityType: "patient",
        entityId: patientId,
        oldValues: pick(before),
        newValues: pick(after),
      });
    }
    return after;
  }).catch(rethrowDuplicateCode);
}

export async function assignNurse(
  user: AuthUser,
  patientId: string,
  nurseId: string
) {
  return withTransaction(async (db) => {
    if (!(await nurses.isActiveNurse(db, nurseId))) {
      throw new HttpError(400, "Nurse not found or inactive");
    }

    const assignment = await assignments.insertAssignment(
      db,
      patientId,
      nurseId
    );
    if (!assignment) {
      throw new HttpError(409, "Nurse already assigned to this patient");
    }

    await recordAudit(db, {
      actorId: user.id,
      patientId,
      action: "assignment.created",
      entityType: "patient_assignment",
      entityId: assignment.id,
      newValues: { nurse_id: nurseId },
    });
    return assignment;
  });
}

export async function endAssignment(
  user: AuthUser,
  patientId: string,
  assignmentId: string
) {
  return withTransaction(async (db) => {
    const assignment = await assignments.endAssignment(
      db,
      patientId,
      assignmentId
    );
    if (!assignment) {
      throw new HttpError(404, "Active assignment not found");
    }

    await recordAudit(db, {
      actorId: user.id,
      patientId,
      action: "assignment.ended",
      entityType: "patient_assignment",
      entityId: assignment.id,
      newValues: {
        nurse_id: assignment.nurse_id,
        ended_at: assignment.ended_at,
      },
    });
    return assignment;
  });
}
