import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { withTransaction } from "../src/db/transaction.js";
import {
  NURSE,
  api,
  auditActions,
  newNote,
  newPatient,
  tokenFor,
  type Api,
} from "./helpers.js";

let admin: Api;
let priya: Api;
let rahul: Api;
let priyaToken: string;
let pid: string;

const times = <T>(count: number, work: (index: number) => Promise<T>) =>
  Promise.all(Array.from({ length: count }, (_, index) => work(index)));

const tally = (responses: { status: number }[]) =>
  responses.map((res) => res.status).sort();

const draft = (extra: object = {}) => ({
  period_start: "2026-01-01T08:00:00Z",
  period_end: "2026-01-01T20:00:00Z",
  summary: "Quiet shift.",
  source_observation_ids: [],
  ...extra,
});

async function candidate(value: string, key: string): Promise<string> {
  const note = await newNote(priya, pid);
  const { rows } = await pool.query(
    `INSERT INTO card_fields
       (patient_id, source_observation_id, field_type, field_key, field_value)
     VALUES ($1, $2, 'preference', $3, $4) RETURNING id`,
    [pid, note, key, value]
  );
  return rows[0].id;
}

beforeAll(async () => {
  priyaToken = await tokenFor("priya");
  admin = api(await tokenFor("admin"));
  priya = api(priyaToken);
  rahul = api(await tokenFor("rahul"));
  pid = await newPatient(admin, NURSE.priya, NURSE.rahul);
});

afterAll(async () => {
  await pool.end();
});

describe("simultaneous requests", () => {
  it("save a note once", async () => {
    const body = {
      capture_type: "text",
      raw_transcript: "Same note.",
      client_note_id: randomUUID(),
    };
    const responses = await times(10, () =>
      priya.post(`/patients/${pid}/observations`, body)
    );
    expect(tally(responses)).toEqual([...Array(9).fill(200), 201]);
    const ids = new Set(responses.map((r) => r.body.observation.id));
    expect(ids.size).toBe(1);
    const [id] = ids;
    const jobs = await pool.query(
      "SELECT 1 FROM processing_jobs WHERE observation_id = $1",
      [id]
    );
    expect(jobs.rowCount).toBe(1);
    expect(await auditActions(id!)).toEqual(["observation.created"]);
  });

  it("create a patient code once and assign a nurse once", async () => {
    const created = await times(5, () =>
      admin.post("/patients", { patient_code: "RACE-1", full_name: "Race" })
    );
    expect(tally(created)).toEqual([201, 409, 409, 409, 409]);
    const { id } = created.find((r) => r.status === 201)!.body.patient;
    const assigned = await times(5, () =>
      admin.post(`/patients/${id}/assignments`, { nurse_id: NURSE.priya })
    );
    expect(tally(assigned)).toEqual([201, 409, 409, 409, 409]);
  });

  it("move a handover forward once", async () => {
    const { id } = (await priya.post(`/patients/${pid}/handovers`, draft()))
      .body.handover;
    const path = `/patients/${pid}/handovers/${id}`;
    expect(tally(await times(5, () => priya.post(`${path}/confirm`)))).toEqual([
      200, 409, 409, 409, 409,
    ]);
    expect(
      tally(await times(5, () => rahul.post(`${path}/acknowledge`)))
    ).toEqual([200, 409, 409, 409, 409]);
    expect(await auditActions(id)).toEqual([
      "handover.created",
      "handover.confirmed",
      "handover.acknowledged",
    ]);
  });

  it("settle a confirm-or-reject race one way", async () => {
    const id = await candidate("Tea", "settle_race");
    const path = `/patients/${pid}/card-fields/${id}`;
    const responses = await times(6, (i) =>
      priya.post(`${path}/${i % 2 ? "confirm" : "reject"}`)
    );
    expect(tally(responses)).toEqual([200, ...Array(5).fill(409)]);
    expect(await auditActions(id)).toHaveLength(1);
  });

  it("do not exhaust the connection pool", async () => {
    const responses = await times(60, (i) =>
      i % 3
        ? priya.get(`/patients/${pid}/observations`)
        : priya.post(`/patients/${pid}/observations`, {
            capture_type: "text",
            raw_transcript: `Load ${i}`,
          })
    );
    expect(responses.every((r) => r.status < 300)).toBe(true);
    expect(pool.waitingCount).toBe(0);
  });
});

describe("when part of a change fails", () => {
  beforeAll(async () => {
    await pool.query(`
      CREATE FUNCTION fail_audit() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'audit failed'; END $$;
      CREATE TRIGGER fail_audit BEFORE INSERT ON audit_logs FOR EACH ROW
      WHEN (NEW.new_values::text LIKE '%FAIL-AUDIT%')
      EXECUTE FUNCTION fail_audit();`);
  });

  it("undoes everything and hides the cause", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const old = await candidate("Tea", "rollback");
    await priya.post(`/patients/${pid}/card-fields/${old}/confirm`);
    const next = await candidate("FAIL-AUDIT", "rollback");

    const responses = [
      await admin.post("/patients", {
        patient_code: "FAIL-AUDIT",
        full_name: "X",
      }),
      await priya.post(`/patients/${pid}/card-fields/${next}/confirm`, {
        supersedes: old,
      }),
    ];
    for (const res of responses) {
      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: "Internal server error" });
    }
    log.mockRestore();

    const patient = await pool.query(
      "SELECT 1 FROM patients WHERE patient_code = 'FAIL-AUDIT'"
    );
    expect(patient.rowCount).toBe(0);
    const cards = await pool.query(
      "SELECT id, status FROM card_fields WHERE id = ANY($1)",
      [[old, next]]
    );
    expect(Object.fromEntries(cards.rows.map((r) => [r.id, r.status]))).toEqual(
      { [old]: "confirmed", [next]: "pending" }
    );
  });

  it("survives losing the connection between two queries", async () => {
    await expect(
      withTransaction(async (db) => {
        const { rows } = await db.query("SELECT pg_backend_pid() AS pid");
        await pool.query("SELECT pg_terminate_backend($1)", [rows[0].pid]);
        await new Promise((resolve) => setTimeout(resolve, 100));
        await db.query("SELECT 1");
      })
    ).rejects.toThrow();
    expect((await priya.get(`/patients/${pid}`)).status).toBe(200);
  });
});

describe("unusual input", () => {
  const post = (path: string, body: string, type = "application/json") =>
    request(app)
      .post(`/api/v1/patients/${pid}/${path}`)
      .set("Authorization", `Bearer ${priyaToken}`)
      .set("Content-Type", type)
      .send(body);

  it.each(["observations", "handovers", "visitors"])(
    "is rejected by %s with 400",
    async (path) => {
      for (const body of ["[]", "null", '"text"', "{}", "{", '{"a":{"b":1}}']) {
        const res = await post(path, body);
        expect(res.status, body).toBe(400);
        expect(res.body, body).toEqual({ error: expect.any(String) });
      }
      expect((await post(path, "a=b", "text/plain")).status).toBe(400);
    }
  );

  it("stores times whose offset PostgreSQL itself would refuse", async () => {
    const res = await priya.post(`/patients/${pid}/observations`, {
      capture_type: "text",
      raw_transcript: "Far offset.",
      observed_at: "2026-01-02T10:00:00+23:00",
    });
    expect(res.status).toBe(201);
    expect(res.body.observation.observed_at).toBe("2026-01-01T11:00:00.000Z");
  });

  it("rejects text with broken Unicode instead of altering it", async () => {
    const res = await post(
      "observations",
      '{"capture_type":"text","raw_transcript":"broken \\ud800 text"}'
    );
    expect(res.status).toBe(400);
  });

  it("keeps emoji and Indian scripts intact", async () => {
    const text = "రోగి నిద్రపోయాడు 😴 — मरीज़ ठीक है";
    const id = await newNote(priya, pid, text);
    const res = await priya.get(`/patients/${pid}/observations/${id}`);
    expect(res.body.observation.raw_transcript).toBe(text);
  });

  it("names a bad patient ID the same way everywhere", async () => {
    const read = await admin.get("/patients/nope");
    const write = await admin.patch("/patients/nope", { room_number: "1" });
    expect([read.status, write.status]).toEqual([400, 400]);
    expect(read.body).toEqual(write.body);
  });
});

it("audits who changed what, without copying note text", async () => {
  const id = await newNote(priya, pid, "Private words.");
  const { rows } = await pool.query(
    "SELECT * FROM audit_logs WHERE entity_id = $1",
    [id]
  );
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({
    actor_id: NURSE.priya,
    patient_id: pid,
    action: "observation.created",
    entity_type: "observation",
  });
  expect(JSON.stringify(rows)).not.toContain("Private words");
});
