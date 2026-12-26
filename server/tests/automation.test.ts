import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/db/pool.js";
import {
  claimJobs,
  completeJob,
  failJob,
  requeueFailedJob,
  requeueFailedJobs,
  saveGeneratedHandover,
  type ClaimedJob,
} from "../src/services/automation.service.js";
import {
  NURSE,
  api,
  auditActions,
  newNote,
  newPatient,
  tokenFor,
  type Api,
} from "./helpers.js";

// Set before the first query, which is when pg reads it.
process.env.PGOPTIONS += "_jobs";

const NOTE = "Prefers warm milk at night.\n Dislikes loud television.";
let admin: Api;
let priya: Api;
let pid: string;

const milk = (extra: object = {}) => ({
  field_type: "preference",
  field_key: "bedtime_drink",
  field_value: "Warm milk",
  source_excerpt: "Prefers warm milk",
  ...extra,
});

const output = (...candidates: object[]) => ({
  generator: "test-model@1",
  candidates,
});

const claimOne = async (): Promise<ClaimedJob> => {
  const jobs = await claimJobs(1);
  expect(jobs).toHaveLength(1);
  return jobs[0]!;
};

const job = async (id: string) =>
  (await pool.query("SELECT * FROM processing_jobs WHERE id = $1", [id]))
    .rows[0];

const expireLease = (id: string) =>
  pool.query(
    "UPDATE processing_jobs SET lease_expires_at = NOW() WHERE id = $1",
    [id]
  );

const cards = async (patient = pid) =>
  (
    await pool.query(
      `SELECT field_value, status, source_observation_id, source_revision_id,
              processing_job_id
       FROM card_fields WHERE patient_id = $1 ORDER BY created_at, field_value`,
      [patient]
    )
  ).rows;

beforeAll(async () => {
  admin = api(await tokenFor("admin"));
  priya = api(await tokenFor("priya"));
});

beforeEach(async () => {
  // Park every earlier job so that each test sees only its own.
  await pool.query(
    `UPDATE processing_jobs
     SET status = 'completed', completed_at = NOW(),
         lease_token = NULL, lease_expires_at = NULL`
  );
  pid = await newPatient(admin, NURSE.priya);
});

afterAll(async () => {
  await pool.end();
});

describe("claiming", () => {
  it("hands each job to one worker only", async () => {
    for (let i = 0; i < 6; i++) await newNote(priya, pid, `Note ${i}`);
    const claims = (
      await Promise.all([claimJobs(3), claimJobs(3), claimJobs(3)])
    ).flat();
    expect(claims).toHaveLength(6);
    expect(new Set(claims.map((c) => c.job_id)).size).toBe(6);
    expect(await claimJobs(3)).toEqual([]);
  });

  it("supplies the exact text version the job refers to", async () => {
    const id = await newNote(priya, pid, NOTE);
    const revision = await priya.post(
      `/patients/${pid}/observations/${id}/revisions`,
      { revised_text: "Prefers warm water." }
    );
    const jobs = await claimJobs(10);
    const base = { patient_id: pid, observation_id: id, attempt: 1 };
    expect(jobs).toHaveLength(2);
    expect(jobs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ ...base, revision_id: null, text: NOTE }),
        expect.objectContaining({
          ...base,
          revision_id: revision.body.revision.id,
          text: "Prefers warm water.",
        }),
      ])
    );
  });

  it("allows only one job per note version", async () => {
    const id = await newNote(priya, pid);
    await expect(
      pool.query("INSERT INTO processing_jobs (observation_id) VALUES ($1)", [
        id,
      ])
    ).rejects.toMatchObject({ code: "23505" });
  });
});

describe("failure and recovery", () => {
  it("requeues every failed job at once, and nothing else", async () => {
    const notes = [await newNote(priya, pid), await newNote(priya, pid)];
    await newNote(priya, pid);
    await pool.query(
      `UPDATE processing_jobs SET status = 'failed', attempts = 3
       WHERE observation_id = ANY($1)`,
      [notes]
    );
    const failed = await pool.query(
      "SELECT 1 FROM processing_jobs WHERE status = 'failed'"
    );
    expect(await requeueFailedJobs()).toBe(failed.rowCount);
    expect(await requeueFailedJobs()).toBe(0);
    const { rows } = await pool.query(
      `SELECT status, attempts FROM processing_jobs
       WHERE observation_id = ANY($1)`,
      [notes]
    );
    expect(rows).toEqual(Array(2).fill({ status: "pending", attempts: 0 }));
  });

  it("delays retries, then fails after the last attempt", async () => {
    await newNote(priya, pid);
    for (const [attempt, delay] of [
      [1, 30],
      [2, 240],
    ] as const) {
      const claim = await claimOne();
      expect(claim.attempt).toBe(attempt);
      expect(await failJob(claim, { message: "timeout" })).toBe("pending");
      expect(await claimJobs(1)).toEqual([]);
      const row = await job(claim.job_id);
      expect(row.error_message).toBe("timeout");
      const wait = (row.available_at.getTime() - Date.now()) / 1000;
      expect(wait).toBeGreaterThan(delay - 5);
      expect(wait).toBeLessThanOrEqual(delay + 1);
      await pool.query(
        "UPDATE processing_jobs SET available_at = NOW() WHERE id = $1",
        [claim.job_id]
      );
    }
    const last = await claimOne();
    expect(await failJob(last, { message: "timeout" })).toBe("failed");
    expect(await claimJobs(1)).toEqual([]);

    expect(await requeueFailedJob(last.job_id)).toBe(true);
    expect(await requeueFailedJob(last.job_id)).toBe(false);
    expect((await claimOne()).attempt).toBe(1);
  });

  it("fails at once when retrying cannot help", async () => {
    await newNote(priya, pid);
    const claim = await claimOne();
    expect(
      await failJob(claim, { message: "bad\0input", retryable: false })
    ).toBe("failed");
  });

  it("reclaims an abandoned job and shuts out the old worker", async () => {
    await newNote(priya, pid, NOTE);
    const lost = await claimOne();
    await expireLease(lost.job_id);
    const current = await claimOne();
    expect(current.job_id).toBe(lost.job_id);
    expect(current.attempt).toBe(2);

    await expect(completeJob(lost, output(milk()))).rejects.toMatchObject({
      status: 409,
    });
    await expect(failJob(lost, { message: "x" })).rejects.toMatchObject({
      status: 409,
    });
    expect(await cards()).toEqual([]);
    expect((await completeJob(current, output(milk()))).created).toBe(1);
  });

  it("fails a job abandoned on its last attempt", async () => {
    await newNote(priya, pid);
    let id = "";
    for (let i = 0; i < 3; i++) {
      id = (await claimOne()).job_id;
      await expireLease(id);
    }
    expect(await claimJobs(1)).toEqual([]);
    expect((await job(id)).status).toBe("failed");
  });
});

describe("persisting candidates", () => {
  it("stores pending facts with provenance and an automation audit entry", async () => {
    const id = await newNote(priya, pid, NOTE);
    const claim = await claimOne();
    expect(
      await completeJob(
        claim,
        output(
          milk(),
          // The excerpt spans the note's line break.
          milk({
            field_type: "avoid",
            field_key: "noise",
            field_value: "Loud TV",
            source_excerpt: "night. Dislikes loud television",
          })
        )
      )
    ).toEqual({ outcome: "completed", created: 2, skipped: 0 });

    const provenance = {
      status: "pending",
      source_observation_id: id,
      source_revision_id: null,
      processing_job_id: claim.job_id,
    };
    expect(await cards()).toEqual([
      { field_value: "Loud TV", ...provenance },
      { field_value: "Warm milk", ...provenance },
    ]);
    expect((await job(claim.job_id)).status).toBe("completed");

    const log = await pool.query(
      `SELECT actor_id, new_values->>'generator' AS generator FROM audit_logs
       WHERE patient_id = $1 AND action = 'card_field.proposed'`,
      [pid]
    );
    expect(log.rows).toEqual([
      { actor_id: null, generator: "test-model@1" },
      { actor_id: null, generator: "test-model@1" },
    ]);
  });

  it.each([
    ["an invented excerpt", milk({ source_excerpt: "Allergic to nuts" })],
    ["a status", milk({ status: "confirmed" })],
    ["an unknown type", milk({ field_type: "diagnosis" })],
    ["a free-form key", milk({ field_key: "Bedtime drink" })],
    ["another patient's ID", milk({ patient_id: randomUUID() })],
  ])("rejects output with %s and stores nothing", async (_name, bad) => {
    await newNote(priya, pid, NOTE);
    const claim = await claimOne();
    await expect(
      completeJob(claim, output(milk(), bad))
    ).rejects.toMatchObject({ status: 400 });
    expect(await cards()).toEqual([]);
    expect((await job(claim.job_id)).status).toBe("processing");
  });

  it("does not repeat a fact that is already pending, confirmed or rejected", async () => {
    await newNote(priya, pid, NOTE);
    const claim = await claimOne();
    expect(
      await completeJob(claim, output(milk(), milk({ field_value: "WARM MILK" })))
    ).toMatchObject({ created: 1, skipped: 1 });
    await expect(completeJob(claim, output(milk()))).rejects.toMatchObject({
      status: 409,
    });

    const list = await priya.get(`/patients/${pid}/card-fields?status=pending`);
    const field = list.body.card_fields[0].id;
    await priya.post(`/patients/${pid}/card-fields/${field}/confirm`);
    await newNote(priya, pid, NOTE);
    expect(
      await completeJob(await claimOne(), output(milk()))
    ).toMatchObject({ created: 0, skipped: 1 });

    // A rejected fact may return with a new note, but not from the same one.
    const other = await newPatient(admin, NURSE.priya);
    const noteId = await newNote(priya, other, NOTE);
    await completeJob(await claimOne(), output(milk()));
    const rejected = (
      await priya.get(`/patients/${other}/card-fields?status=pending`)
    ).body.card_fields[0].id;
    await priya.post(`/patients/${other}/card-fields/${rejected}/reject`);
    await priya.post(`/patients/${other}/observations/${noteId}/revisions`, {
      revised_text: `${NOTE} Sleeps well.`,
    });
    expect(
      await completeJob(await claimOne(), output(milk()))
    ).toMatchObject({ created: 0, skipped: 1 });
    await newNote(priya, other, NOTE);
    expect(
      await completeJob(await claimOne(), output(milk()))
    ).toMatchObject({ created: 1, skipped: 0 });
  });

  it("leaves a confirmed fact alone when a conflicting one arrives", async () => {
    await newNote(priya, pid, NOTE);
    await completeJob(await claimOne(), output(milk()));
    const first = (
      await priya.get(`/patients/${pid}/card-fields?status=pending`)
    ).body.card_fields[0].id;
    await priya.post(`/patients/${pid}/card-fields/${first}/confirm`);

    await newNote(priya, pid, "Now wants warm water.");
    await completeJob(
      await claimOne(),
      output(milk({ field_value: "Warm water", source_excerpt: "warm water" }))
    );
    const pending = (
      await priya.get(`/patients/${pid}/card-fields?status=pending`)
    ).body.card_fields;
    expect(pending).toHaveLength(1);
    expect(pending[0].conflicting_field.id).toBe(first);
    const confirmed = await priya.get(`/patients/${pid}/card-fields`);
    expect(confirmed.body.card_fields).toMatchObject([
      { id: first, field_value: "Warm milk" },
    ]);
  });

  it("retires unreviewed facts when their note is corrected", async () => {
    const id = await newNote(priya, pid, NOTE);
    await completeJob(await claimOne(), output(milk()));
    const revision = await priya.post(
      `/patients/${pid}/observations/${id}/revisions`,
      { revised_text: "Prefers warm water." }
    );
    const stale = (
      await priya.get(`/patients/${pid}/card-fields?status=pending`)
    ).body.card_fields[0];
    expect(stale.source_is_current).toBe(false);

    await completeJob(
      await claimOne(),
      output(milk({ field_value: "Warm water", source_excerpt: "warm water" }))
    );
    expect(await cards()).toMatchObject([
      { field_value: "Warm milk", status: "superseded", source_revision_id: null },
      {
        field_value: "Warm water",
        status: "pending",
        source_revision_id: revision.body.revision.id,
      },
    ]);
    expect(await auditActions(stale.id)).toEqual([
      "card_field.proposed",
      "card_field.superseded",
    ]);
  });

  it("discards results for text that was corrected meanwhile", async () => {
    const id = await newNote(priya, pid, NOTE);
    const claim = await claimOne();
    await priya.post(`/patients/${pid}/observations/${id}/revisions`, {
      revised_text: "Prefers warm water.",
    });
    expect(await completeJob(claim, output(milk()))).toEqual({
      outcome: "outdated",
      created: 0,
      skipped: 1,
    });
    expect(await cards()).toEqual([]);
    expect((await job(claim.job_id)).status).toBe("completed");
  });
});

describe("database guarantees", () => {
  it("refuses automated facts that are not pending or cite another note", async () => {
    const id = await newNote(priya, pid, NOTE);
    const other = await newNote(priya, pid, "Other note.");
    const { rows } = await pool.query(
      "SELECT id FROM processing_jobs WHERE observation_id = $1",
      [id]
    );
    const insert = (observation: string, status: string) =>
      pool.query(
        `INSERT INTO card_fields
           (patient_id, source_observation_id, processing_job_id, field_type,
            field_key, field_value, status, confirmed_by, confirmed_at)
         VALUES ($1, $2, $3, 'preference', 'k', 'v', $4, $5, NOW())`,
        [pid, observation, rows[0].id, status, NURSE.priya]
      );
    await expect(insert(id, "confirmed")).rejects.toThrow("must start pending");
    await expect(insert(other, "pending")).rejects.toMatchObject({
      code: "23503",
    });
  });

  it("refuses to rewrite the content or source of a fact", async () => {
    await newNote(priya, pid, NOTE);
    await completeJob(await claimOne(), output(milk()));
    await expect(
      pool.query(
        "UPDATE card_fields SET field_value = 'x' WHERE patient_id = $1",
        [pid]
      )
    ).rejects.toThrow("immutable");
  });
});

describe("generated handovers", () => {
  const draft = (source: string, extra: object = {}) => ({
    generation_id: randomUUID(),
    generator: "test-model@1",
    patient_id: pid,
    outgoing_nurse_id: NURSE.priya,
    period_start: "2026-01-01T08:00:00Z",
    period_end: "2026-01-01T20:00:00Z",
    summary: "Quiet shift.",
    source_observation_ids: [source],
    ...extra,
  });

  it("stores one draft per generation, awaiting the nurse", async () => {
    const input = draft(await newNote(priya, pid));
    const first = await saveGeneratedHandover(input);
    const [again, twin] = await Promise.all([
      saveGeneratedHandover(input),
      saveGeneratedHandover(input),
    ]);
    expect([again.id, twin.id]).toEqual([first.id, first.id]);
    expect(first).toMatchObject({ status: "draft", is_generated: true });
    expect(await auditActions(first.id)).toEqual(["handover.created"]);
    const log = await pool.query(
      "SELECT actor_id FROM audit_logs WHERE entity_id = $1",
      [first.id]
    );
    expect(log.rows).toEqual([{ actor_id: null }]);
    await expect(
      saveGeneratedHandover({ ...input, summary: "Different." })
    ).rejects.toMatchObject({ status: 409 });

    const confirmed = await priya.post(
      `/patients/${pid}/handovers/${first.id}/confirm`
    );
    expect(confirmed.body.handover.status).toBe("confirmed");
  });

  it("keeps the notes behind each point", async () => {
    const source = await newNote(priya, pid);
    const second = await newNote(priya, pid);
    const items = [
      { text: "Slept well.", source_observation_ids: [source] },
      { text: "Ate little.", source_observation_ids: [source, second] },
    ];
    const input = draft(source, {
      source_observation_ids: [source, second],
      items,
    });
    const saved = await saveGeneratedHandover(input);
    expect((await saveGeneratedHandover(input)).id).toBe(saved.id);
    const res = await priya.get(`/patients/${pid}/handovers/${saved.id}`);
    expect(res.body.handover.items).toEqual(items);

    await expect(
      saveGeneratedHandover({ ...input, items: items.slice(1) })
    ).rejects.toMatchObject({ status: 409 });
    for (const bad of [
      [{ text: "Not among the sources.", source_observation_ids: [randomUUID()] }],
      [{ text: "No source.", source_observation_ids: [] }],
      [{ text: " ", source_observation_ids: [source] }],
    ]) {
      await expect(
        saveGeneratedHandover(draft(source, { items: bad }))
      ).rejects.toMatchObject({ status: 400 });
    }
  });

  it("has room for the longest note as one labelled point", async () => {
    const source = await newNote(priya, pid, "a".repeat(10_000));
    const text = `Unconfirmed: ${"a".repeat(10_000)}`;
    const saved = await saveGeneratedHandover(
      draft(source, { items: [{ text, source_observation_ids: [source] }] })
    );
    expect(saved.items[0]!.text).toBe(text);
  });

  it("requires sources from the patient and an assigned nurse", async () => {
    const source = await newNote(priya, pid);
    const other = await newPatient(admin, NURSE.priya);
    const foreign = await newNote(priya, other);
    for (const extra of [
      { source_observation_ids: [] },
      { source_observation_ids: [source, foreign] },
      { outgoing_nurse_id: NURSE.rahul },
      { status: "confirmed" },
    ]) {
      await expect(
        saveGeneratedHandover(draft(source, extra))
      ).rejects.toMatchObject({ status: 400 });
    }
  });
});
