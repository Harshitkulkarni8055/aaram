import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { NURSE, api, auditActions, newNote, newPatient, tokenFor, type Api } from "./helpers.js";

const patient = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;
const url = (n: number) => `/api/v1/patients/${patient(n)}/observations`;
let anjali: string;
let nurse: Api;
let admin: Api;

const list = (n: number, query = "") =>
  request(app)
    .get(url(n) + query)
    .set("Authorization", `Bearer ${anjali}`);

const create = (n: number, body: object) =>
  request(app)
    .post(url(n))
    .set("Authorization", `Bearer ${anjali}`)
    .send(body);

const note = (extra: object = {}) => {
  const client_note_id = randomUUID();
  return {
    capture_type: "text",
    raw_transcript: "Automated test note.",
    client_note_id,
    ...extra,
  };
};

beforeAll(async () => {
  anjali = await tokenFor("anjali");
  nurse = api(anjali);
  admin = api(await tokenFor("admin"));
});

afterAll(async () => {
  await pool.end();
});

describe("GET observations", () => {
  it("shows the latest revision beside the original note", async () => {
    const res = await list(2);
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
    const seeded = res.body.observations.find(
      (o: { id: string }) => o.id === "20000000-0000-4000-8000-000000000003"
    );
    expect(seeded.author_name).toBe("Anjali Rao");
    expect(seeded.revision_number).toBe(1);
    expect(seeded.current_text).toContain("longer distances");
    expect(seeded.raw_transcript).not.toContain("longer distances");
  });

  it("returns newest first and pages", async () => {
    const newest = await list(1, "?limit=1");
    const older = await list(1, "?limit=1&offset=1");
    expect(newest.body.observations.map((o: { id: string }) => o.id)).toEqual([
      "20000000-0000-4000-8000-000000000002",
    ]);
    expect(older.body.observations.map((o: { id: string }) => o.id)).toEqual([
      "20000000-0000-4000-8000-000000000001",
    ]);
  });

  it.each(["?limit=0", "?limit=101", "?offset=-1", "?limit=abc"])(
    "rejects %s",
    async (query) => {
      expect((await list(1, query)).status).toBe(400);
    }
  );

  it("requires a token and an assignment", async () => {
    expect((await request(app).get(url(1))).status).toBe(401);
    expect((await list(4)).status).toBe(404);
  });
});

describe("POST observations", () => {
  it("stores a note under the signed-in nurse", async () => {
    const res = await create(
      2,
      note({
        author_id: "00000000-0000-4000-8000-000000000003",
        observed_at: "2026-01-02T10:00:00+05:30",
      })
    );
    expect(res.status).toBe(201);
    expect(res.body.observation).toMatchObject({
      patient_id: patient(2),
      author_id: "00000000-0000-4000-8000-000000000002",
      raw_transcript: "Automated test note.",
      current_text: "Automated test note.",
      language: "en",
      observed_at: "2026-01-02T04:30:00.000Z",
    });
  });

  it("returns the first note when an identical request is retried", async () => {
    const body = note();
    const first = await create(2, body);
    const retry = await create(2, body);
    expect(first.status).toBe(201);
    expect(retry.status).toBe(200);
    expect(retry.body.observation.id).toBe(first.body.observation.id);
  });

  it("refuses to reuse a note ID for different text or another patient", async () => {
    const body = note();
    await create(2, body);
    const changed = await create(2, { ...body, raw_transcript: "Other." });
    const moved = await create(1, body);
    expect(changed.status).toBe(409);
    expect(moved.status).toBe(409);
    expect(moved.body).toEqual({ error: "Note ID already used" });
  });

  it.each([
    ["blank text", { raw_transcript: "  " }],
    ["a NUL character", { raw_transcript: "a\u0000b" }],
    ["unknown capture type", { capture_type: "video" }],
    ["a future time", { observed_at: "2999-01-01T00:00:00Z" }],
    ["a time PostgreSQL cannot store", { observed_at: "0000-01-01T00:00:00Z" }],
    ["a bad note ID", { client_note_id: "x" }],
  ])("rejects %s", async (_name, extra) => {
    expect((await create(2, note(extra))).status).toBe(400);
  });

  it("rejects an unassigned patient without storing the note", async () => {
    const body = note();
    expect((await create(4, body)).status).toBe(404);
    const stored = await pool.query(
      "SELECT 1 FROM observations WHERE client_note_id = $1",
      [body.client_note_id]
    );
    expect(stored.rowCount).toBe(0);
  });
});

const jobs = async (observationId: string) =>
  (
    await pool.query(
      `SELECT revision_id, job_type, status FROM processing_jobs
       WHERE observation_id = $1 ORDER BY created_at`,
      [observationId]
    )
  ).rows;

describe("processing jobs", () => {
  it("queues one job per note, not one per retry", async () => {
    const body = note();
    const { id } = (await create(2, body)).body.observation;
    await create(2, body);
    expect(await jobs(id)).toEqual([
      { revision_id: null, job_type: "structure_note", status: "pending" },
    ]);
    expect(await auditActions(id)).toEqual(["observation.created"]);
  });

  it("saves neither the note nor its job when queuing fails", async () => {
    const body = note({ raw_transcript: "FAIL JOB" });
    await pool.query(`
      CREATE FUNCTION fail_job() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF (SELECT raw_transcript FROM observations WHERE id = NEW.observation_id) = 'FAIL JOB'
        THEN RAISE EXCEPTION 'job failed'; END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER fail_job BEFORE INSERT ON processing_jobs
      FOR EACH ROW EXECUTE FUNCTION fail_job();`);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await create(2, body)).status).toBe(500);
    log.mockRestore();
    const stored = await pool.query(
      "SELECT 1 FROM observations WHERE client_note_id = $1",
      [body.client_note_id]
    );
    expect(stored.rowCount).toBe(0);
  });
});

describe("revisions", () => {
  it("corrects a note while keeping the original, a job and an audit entry", async () => {
    const pid = await newPatient(admin, NURSE.anjali);
    const id = await newNote(nurse, pid, "Drinks tea.");
    const path = `/patients/${pid}/observations/${id}`;

    const first = await nurse.post(`${path}/revisions`, {
      revised_text: "Drinks green tea.",
      edit_reason: "Clarified",
    });
    expect(first.status).toBe(201);
    expect(first.body.revision).toMatchObject({
      revision_number: 1,
      edited_by: NURSE.anjali,
    });

    const { observation } = (await nurse.get(path)).body;
    expect(observation.raw_transcript).toBe("Drinks tea.");
    expect(observation.current_text).toBe("Drinks green tea.");
    expect(observation.revisions).toHaveLength(1);
    expect((await jobs(id))[1].revision_id).toBe(first.body.revision.id);
    expect(await auditActions(first.body.revision.id)).toEqual([
      "observation.revised",
    ]);

    const repeat = await nurse.post(`${path}/revisions`, {
      revised_text: "Drinks green tea.",
    });
    expect(repeat.status).toBe(409);
  });

  it("numbers concurrent corrections without collisions", async () => {
    const pid = await newPatient(admin, NURSE.anjali);
    const id = await newNote(nurse, pid);
    const results = await Promise.all(
      [1, 2, 3, 4].map((n) =>
        nurse.post(`/patients/${pid}/observations/${id}/revisions`, {
          revised_text: `Version ${n}`,
        })
      )
    );
    expect(
      results.map((r) => r.body.revision?.revision_number).sort()
    ).toEqual([1, 2, 3, 4]);
  });

  it("hides a note reached through another authorized patient", async () => {
    const path =
      `/patients/${patient(1)}/observations/20000000-0000-4000-8000-000000000003`;
    expect((await nurse.get(path)).status).toBe(404);
    expect(
      (await nurse.post(`${path}/revisions`, { revised_text: "x" })).status
    ).toBe(404);
    expect(
      (await nurse.get(`/patients/${patient(1)}/observations/nope`)).status
    ).toBe(400);
  });

  it("makes originals and history immutable in the database", async () => {
    const id = "20000000-0000-4000-8000-000000000003";
    for (const sql of [
      `UPDATE observations SET raw_transcript = 'x' WHERE id = '${id}'`,
      `DELETE FROM observations WHERE id = '${id}'`,
      `UPDATE observation_revisions SET revised_text = 'x'`,
      `DELETE FROM observation_revisions`,
    ]) {
      await expect(pool.query(sql)).rejects.toThrow("immutable");
    }
  });
});
