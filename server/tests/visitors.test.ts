import { afterAll, beforeAll, expect, it } from "vitest";
import { pool } from "../src/db/pool.js";
import {
  NURSE,
  api,
  auditActions,
  newPatient,
  tokenFor,
  type Api,
} from "./helpers.js";

let admin: Api;
let priya: Api;
let pid: string;

beforeAll(async () => {
  admin = api(await tokenFor("admin"));
  priya = api(await tokenFor("priya"));
  pid = await newPatient(admin, NURSE.priya);
});

afterAll(async () => {
  await pool.end();
});

it("records a visitor without media or consent", async () => {
  const res = await priya.post(`/patients/${pid}/visitors`, {
    full_name: "Mary",
    relationship: "Daughter",
  });
  expect(res.status).toBe(201);
  expect(res.body.visitor).toMatchObject({
    recorded_by: NURSE.priya,
    consent_given: false,
    consent_at: null,
  });
  expect(await auditActions(res.body.visitor.id)).toEqual(["visitor.created"]);
  const list = await priya.get(`/patients/${pid}/visitors`);
  expect(list.body.visitors).toHaveLength(1);
});

it.each(["photo_ref", "voice_message_ref"])(
  "stores %s only with consent",
  async (field) => {
    const body = { full_name: "Mary", [field]: "visitors/mary-1" };
    expect((await priya.post(`/patients/${pid}/visitors`, body)).status).toBe(
      400
    );
    const res = await priya.post(`/patients/${pid}/visitors`, {
      ...body,
      consent_given: true,
    });
    expect(res.status).toBe(201);
    expect(res.body.visitor.consent_at).not.toBeNull();

    await expect(
      pool.query(
        `INSERT INTO visitors (patient_id, recorded_by, full_name, ${field})
         VALUES ($1, $2, 'Mary', 'x')`,
        [pid, NURSE.priya]
      )
    ).rejects.toMatchObject({ code: "23514" });
  }
);

it.each(["https://evil.test/x", "../secret", "/etc/passwd"])(
  "rejects media reference %s",
  async (photo_ref) => {
    const res = await priya.post(`/patients/${pid}/visitors`, {
      full_name: "Mary",
      consent_given: true,
      photo_ref,
    });
    expect(res.status).toBe(400);
  }
);

it("requires an assignment", async () => {
  const other = await newPatient(admin);
  expect((await priya.get(`/patients/${other}/visitors`)).status).toBe(404);
  expect(
    (await priya.post(`/patients/${other}/visitors`, { full_name: "M" })).status
  ).toBe(404);
});
