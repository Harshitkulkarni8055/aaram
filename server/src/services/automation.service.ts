import { z } from "zod";
import { pool } from "../db/pool.js";
import { withTransaction } from "../db/transaction.js";
import { HttpError } from "../errors.js";
import { isAssigned } from "../repositories/assignment.repository.js";
import { recordAudit } from "../repositories/audit.repository.js";
import * as cardFields from "../repositories/card-field.repository.js";
import type { Handover } from "../repositories/handover.repository.js";
import * as jobs from "../repositories/job.repository.js";
import { isActiveNurse } from "../repositories/nurse.repository.js";
import * as observations from "../repositories/observation.repository.js";
import { lockPatient } from "../repositories/patient.repository.js";
import { handoverFields, id, parse, periodInOrder, text } from "../validation.js";
import { saveDraft } from "./handover.service.js";

export type { ClaimedJob, JobLease } from "../repositories/job.repository.js";

const generator = text(100);

// Strict: output that tries to set a status or patient is refused outright.
const outputSchema = z.strictObject({
  generator,
  candidates: z
    .array(
      z.strictObject({
        field_type: z.enum([
          "preference",
          "avoid",
          "care_need",
          "family_contact",
          "medical_flag",
        ]),
        // A fixed form, so that facts on one topic are seen to conflict.
        field_key: z.string().regex(/^[a-z][a-z0-9_]{0,63}$/),
        field_value: text(500),
        source_excerpt: text(2_000),
      })
    )
    .max(50),
});

const generatedHandoverSchema = z
  .strictObject({
    ...handoverFields,
    source_observation_ids: handoverFields.source_observation_ids.min(1),
    items: z
      .array(
        z.strictObject({
          // The longest note, 10,000 characters, plus a label.
          text: text(11_000),
          source_observation_ids: z.array(id).min(1).max(500),
        })
      )
      .max(100)
      .default([]),
    generation_id: id,
    generator,
    patient_id: id,
    outgoing_nurse_id: id,
  })
  .refine(periodInOrder, { path: ["period_end"] })
  // The handover's own sources are checked against the patient on saving.
  .refine(
    (input) =>
      input.items.every((item) =>
        item.source_observation_ids.every((source) =>
          input.source_observation_ids.includes(source)
        )
      ),
    { path: ["items"] }
  );

export type JobOutput = z.input<typeof outputSchema>;
export type GeneratedHandover = z.input<typeof generatedHandoverSchema>;

export interface CompletionResult {
  /** "outdated": the note was corrected meanwhile, so nothing was stored. */
  outcome: "completed" | "outdated";
  created: number;
  skipped: number;
}

const leaseLost = () => new HttpError(409, "Job lease lost");
const collapse = (value: string) => value.replace(/\s+/g, " ").trim();

/** Claims due jobs for ten minutes each, including abandoned ones. */
export async function claimJobs(limit = 1): Promise<jobs.ClaimedJob[]> {
  await jobs.failExhaustedJobs(pool);
  return jobs.claimJobs(pool, limit);
}

/** Stores a job's candidate facts as pending and completes it, or does neither. */
export async function completeJob(
  lease: jobs.JobLease,
  output: unknown
): Promise<CompletionResult> {
  const { generator, candidates } = parse(outputSchema, output);

  return withTransaction(async (db) => {
    const job = await jobs.lockLeasedJob(db, lease);
    if (!job) throw leaseLost();

    // Hold off corrections and nurse decisions until these facts are stored.
    await observations.lockObservation(db, job.observation_id);
    await lockPatient(db, job.patient_id);
    const note = (await observations.findObservation(
      db,
      job.patient_id,
      job.observation_id
    ))!;

    if (note.revision_id !== job.revision_id) {
      await jobs.markCompleted(db, lease.job_id);
      return { outcome: "outdated", created: 0, skipped: candidates.length };
    }

    const source = collapse(note.current_text);
    candidates.forEach((candidate, index) => {
      if (!source.includes(collapse(candidate.source_excerpt))) {
        throw new HttpError(
          400,
          `Invalid candidates.${index}.source_excerpt: not in the source text`
        );
      }
    });

    const audit = (
      field: cardFields.CardField,
      action: "proposed" | "superseded"
    ) =>
      recordAudit(db, {
        actorId: null,
        patientId: job.patient_id,
        action: `card_field.${action}`,
        entityType: "card_field",
        entityId: field.id,
        newValues: {
          status: field.status,
          field_value: field.field_value,
          processing_job_id: lease.job_id,
          generator,
        },
      });

    const retired = await cardFields.supersedeOutdatedCandidates(
      db,
      job.observation_id,
      job.revision_id
    );
    for (const field of retired) await audit(field, "superseded");

    let created = 0;
    for (const candidate of candidates) {
      const field = await cardFields.insertCandidate(db, {
        ...candidate,
        patient_id: job.patient_id,
        source_observation_id: job.observation_id,
        source_revision_id: job.revision_id,
        processing_job_id: lease.job_id,
      });
      if (field) {
        await audit(field, "proposed");
        created += 1;
      }
    }

    await jobs.markCompleted(db, lease.job_id);
    return {
      outcome: "completed",
      created,
      skipped: candidates.length - created,
    };
  });
}

/** Schedules a retry, or fails the job for good. Keep note text out of message. */
export async function failJob(
  lease: jobs.JobLease,
  failure: { message: string; retryable?: boolean }
): Promise<"pending" | "failed"> {
  const status = await jobs.recordFailure(
    pool,
    lease,
    failure.message.replaceAll("\0", "").slice(0, 1_000),
    failure.retryable ?? true
  );
  if (!status) throw leaseLost();
  return status;
}

/** Gives a failed job a fresh set of attempts; false if it is not failed. */
export const requeueFailedJob = (jobId: string) =>
  jobs.requeueFailedJob(pool, parse(id, jobId));

/** Requeues every failed job, for use after an outage; returns how many. */
export const requeueFailedJobs = () => jobs.requeueFailedJobs(pool);

/** Stores a generated draft for the outgoing nurse to confirm. */
export const saveGeneratedHandover = async (input: unknown): Promise<Handover> =>
  (await storeGeneratedHandover(input)).handover;

/** The same, also telling whether this call created the draft. */
export async function storeGeneratedHandover(input: unknown) {
  const { patient_id, outgoing_nurse_id, generator, ...draft } = parse(
    generatedHandoverSchema,
    input
  );

  return withTransaction(async (db) => {
    if (
      !(await isActiveNurse(db, outgoing_nurse_id)) ||
      !(await isAssigned(db, patient_id, outgoing_nurse_id))
    ) {
      throw new HttpError(
        400,
        "Outgoing nurse must be assigned to this patient"
      );
    }
    return saveDraft(db, patient_id, outgoing_nurse_id, draft, {
      actorId: null,
      generator,
    });
  });
}
