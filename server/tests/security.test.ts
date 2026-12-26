import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import request from "supertest";
import { app } from "../src/app.js";
import { env } from "../src/config/env.js";
import { pool } from "../src/db/pool.js";
import {
  NURSE,
  api,
  login,
  newNote,
  newPatient,
  tokenFor,
  type Api,
} from "./helpers.js";

let admin: Api;
let priya: Api;
let rahulToken: string;
let pid: string;

const sign = (claims: object, options: jwt.SignOptions = {}) =>
  jwt.sign(claims, env.JWT_SECRET, {
    issuer: "aaram-api",
    audience: "aaram-client",
    ...options,
  });

const valid = () => ({
  sub: NURSE.priya,
  jti: randomUUID(),
  exp: Math.floor(Date.now() / 1000) + 600,
});

beforeAll(async () => {
  admin = api(await tokenFor("admin"));
  priya = api(await tokenFor("priya"));
  rahulToken = await tokenFor("rahul");
  pid = await newPatient(admin, NURSE.priya);
});

afterAll(async () => {
  await pool.end();
});

describe("tokens", () => {
  const without = (key: string) =>
    Object.fromEntries(Object.entries(valid()).filter(([k]) => k !== key));

  it("accepts the baseline token the cases below are derived from", async () => {
    expect((await api(sign(valid())).get("/auth/me")).status).toBe(200);
  });

  it.each([
    ["unsigned", () => jwt.sign(valid(), "", { algorithm: "none" })],
    ["without a subject", () => sign(without("sub"))],
    ["without an ID", () => sign(without("jti"))],
    ["without an expiry", () => sign(without("exp"))],
    ["not yet valid", () => sign({ ...valid(), nbf: valid().exp })],
    ["with a malformed subject", () => sign({ ...valid(), sub: "' OR 1=1" })],
    ["with a malformed ID", () => sign({ ...valid(), jti: "x" })],
    ["for an unknown user", () => sign({ ...valid(), sub: randomUUID() })],
  ])("rejects a token %s", async (_name, token) => {
    const res = await api(token()).get("/auth/me");
    expect(res.status).toBe(401);
  });

  it("takes the role from the database, not the token", async () => {
    const token = sign({ ...valid(), role: "admin" });
    expect((await api(token).get("/nurses")).status).toBe(403);
  });

  it("rejects a token whose payload was changed", async () => {
    const [header, , signature] = sign(valid()).split(".");
    const forged = Buffer.from(
      JSON.stringify({ ...valid(), sub: "00000000-0000-4000-8000-000000000001" })
    ).toString("base64url");
    const res = await api(`${header}.${forged}.${signature}`).get("/auth/me");
    expect(res.status).toBe(401);
  });

  it("blocks an account as soon as it is disabled", async () => {
    const { rows } = await pool.query(
      `INSERT INTO users (full_name, email, password_hash)
       SELECT 'Leaving Nurse', 'leaving@aaram.test', password_hash
       FROM users WHERE id = $1 RETURNING id`,
      [NURSE.priya]
    );
    const token = await tokenFor("leaving");
    expect((await api(token).get("/auth/me")).status).toBe(200);
    await pool.query("UPDATE users SET is_active = FALSE WHERE id = $1", [
      rows[0].id,
    ]);
    expect((await api(token).get("/auth/me")).status).toBe(401);
    expect((await login("leaving@aaram.test", "AaramDemo@123")).status).toBe(
      401
    );
  });
});

describe("every documented operation", () => {
  const operations: [string, string][] = [];
  let current = "";
  for (const line of readFileSync("docs/openapi.yaml", "utf8").split(/\r?\n/)) {
    current = /^  (\/\S*):$/.exec(line)?.[1] ?? current;
    const method = /^    (get|post|patch|put|delete):$/.exec(line)?.[1];
    if (method && !["/health", "/auth/login"].includes(current)) {
      operations.push([method, current]);
    }
  }

  const send = (method: string, path: string, token?: string) => {
    const url = path
      .replace("{patientId}", pid)
      .replace(/\{\w+\}/g, () => randomUUID());
    const req = request(app)[method as "get" | "post" | "patch"](
      `/api/v1${url}`
    );
    return token ? req.set("Authorization", `Bearer ${token}`) : req;
  };

  it("covers the API", () => {
    expect(operations.length).toBeGreaterThan(20);
  });

  it.each(operations)("%s %s needs a token", async (method, path) => {
    const res = await send(method, path);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Authentication required" });
  });

  it.each(operations.filter(([, path]) => path.includes("{patientId}")))(
    "%s %s is closed to an unassigned nurse",
    async (method, path) => {
      const res = await send(method, path, rahulToken);
      expect([403, 404]).toContain(res.status);
      expect(res.body.error).not.toBe("Route not found");
    }
  );
});

it("never reaches a record through another patient's path", async () => {
  const other = await newPatient(admin, NURSE.priya);
  const note = await newNote(priya, pid);
  const { rows } = await pool.query(
    `INSERT INTO card_fields
       (patient_id, source_observation_id, field_type, field_key, field_value)
     VALUES ($1, $2, 'preference', 'crossing', 'Tea') RETURNING id`,
    [pid, note]
  );
  const handover = (
    await priya.post(`/patients/${pid}/handovers`, {
      period_start: "2026-01-01T08:00:00Z",
      period_end: "2026-01-01T20:00:00Z",
      summary: "Quiet.",
      source_observation_ids: [note],
    })
  ).body.handover.id;
  const field = rows[0].id;
  const base = `/patients/${other}`;
  const responses = await Promise.all([
    priya.get(`${base}/observations/${note}`),
    priya.post(`${base}/observations/${note}/revisions`, { revised_text: "x" }),
    priya.post(`${base}/card-fields/${field}/confirm`),
    priya.post(`${base}/card-fields/${field}/reject`),
    priya.get(`${base}/handovers/${handover}`),
    priya.post(`${base}/handovers/${handover}/confirm`),
    priya.post(`${base}/handovers/${handover}/acknowledge`),
  ]);
  expect(responses.map((r) => r.status)).toEqual(Array(7).fill(404));
  for (const list of ["observations", "card-fields?status=pending", "handovers"]) {
    const { body } = await priya.get(`${base}/${list}`);
    expect(Object.values(body)).toEqual([[]]);
  }
});

describe("SQL injection", () => {
  const payloads = [
    "'; DROP TABLE observations; --",
    "' OR '1'='1",
    "$1); DELETE FROM users; --",
    "\\'; SELECT pg_sleep(5); --",
  ];

  it.each(payloads)("stores %s as plain text", async (payload) => {
    const note = await newNote(priya, pid, payload);
    await priya.post(`/patients/${pid}/observations/${note}/revisions`, {
      revised_text: `${payload}!`,
      edit_reason: payload,
    });
    const { observation } = (
      await priya.get(`/patients/${pid}/observations/${note}`)
    ).body;
    expect(observation.raw_transcript).toBe(payload);
    expect(observation.current_text).toBe(`${payload}!`);

    const visitor = await priya.post(`/patients/${pid}/visitors`, {
      full_name: payload,
      relationship: payload,
    });
    expect(visitor.body.visitor.full_name).toBe(payload);
    const patient = await admin.patch(`/patients/${pid}`, {
      full_name: payload,
    });
    expect(patient.body.patient.full_name).toBe(payload);
  });

  it.each(payloads)("rejects %s where an ID or option belongs", async (p) => {
    const q = encodeURIComponent(p);
    const responses = await Promise.all([
      priya.get(`/patients/${q}`),
      priya.get(`/patients?limit=${q}`),
      priya.get(`/patients?offset=${q}`),
      priya.get(`/patients/${pid}/card-fields?status=${q}`),
      priya.get(`/patients/${pid}/observations/${q}`),
      priya.get(`/patients/${pid}/handovers/${q}`),
      admin.post(`/patients/${pid}/assignments`, { nurse_id: p }),
      login(p, p),
      login(`${p}@aaram.test`, "x"),
    ]);
    expect(responses.map((r) => r.status)).toEqual(Array(9).fill(400));
    expect((await login("priya@aaram.test", p)).status).toBe(401);
    // Undo that failed attempt, which counts towards the login limit.
    expect((await login("priya@aaram.test", "AaramDemo@123")).status).toBe(200);
  });
});

it("logs a lost connection without its internals", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const client = { secretKey: 12345, connectionParameters: { user: "u" } };
  pool.emit(
    "error",
    Object.assign(new Error("terminated"), { client }),
    client as never
  );
  const logged = log.mock.calls.flat();
  log.mockRestore();
  expect(logged.join(" ")).toContain("terminated");
  expect(logged.every((part) => typeof part === "string")).toBe(true);
});
