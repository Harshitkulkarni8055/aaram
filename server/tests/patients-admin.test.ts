import { randomUUID } from "node:crypto";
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

beforeAll(async () => {
  admin = api(await tokenFor("admin"));
  priya = api(await tokenFor("priya"));
});

afterAll(async () => {
  await pool.end();
});

it("creates a patient and rejects a duplicate code", async () => {
  const body = {
    patient_code: "NEW-1",
    full_name: "New Patient",
    date_of_birth: "1950-02-28",
  };
  const res = await admin.post("/patients", body);
  expect(res.status).toBe(201);
  expect(res.body.patient).toMatchObject({ ...body, is_active: true });
  expect(await auditActions(res.body.patient.id)).toEqual(["patient.created"]);
  expect((await admin.post("/patients", body)).status).toBe(409);
});

it.each([
  [{ patient_code: "NEW-2" }],
  [{ patient_code: "NEW-2", full_name: " " }],
  [{ patient_code: "NEW-2", full_name: "A", date_of_birth: "1950-02-30" }],
  [{ patient_code: "NEW-2", full_name: "A", date_of_birth: "2999-01-01" }],
])("rejects invalid patient %j", async (body) => {
  expect((await admin.post("/patients", body)).status).toBe(400);
});

it("updates only the given fields and audits the change", async () => {
  const id = await newPatient(admin);
  const res = await admin.patch(`/patients/${id}`, { room_number: "202" });
  expect(res.status).toBe(200);
  expect(res.body.patient).toMatchObject({
    room_number: "202",
    full_name: "Test Patient",
  });
  const log = await pool.query(
    `SELECT old_values, new_values FROM audit_logs
     WHERE entity_id = $1 AND action = 'patient.updated'`,
    [id]
  );
  expect(log.rows).toEqual([
    { old_values: { room_number: null }, new_values: { room_number: "202" } },
  ]);
  expect((await admin.patch(`/patients/${id}`, {})).status).toBe(400);
  expect(
    (await admin.patch(`/patients/${randomUUID()}`, { room_number: "1" })).status
  ).toBe(404);
});

it("can deactivate and reactivate a patient", async () => {
  const id = await newPatient(admin, NURSE.priya);
  await admin.patch(`/patients/${id}`, { is_active: false });
  expect((await priya.get(`/patients/${id}`)).status).toBe(404);
  await admin.patch(`/patients/${id}`, { is_active: true });
  expect((await priya.get(`/patients/${id}`)).status).toBe(200);
});

it("grants and removes access through assignments", async () => {
  const id = await newPatient(admin);
  expect((await priya.get(`/patients/${id}`)).status).toBe(404);

  const res = await admin.post(`/patients/${id}/assignments`, {
    nurse_id: NURSE.priya,
  });
  expect(res.status).toBe(201);
  const assignment = res.body.assignment.id;
  expect((await priya.get(`/patients/${id}`)).status).toBe(200);
  expect(
    (await admin.post(`/patients/${id}/assignments`, { nurse_id: NURSE.priya }))
      .status
  ).toBe(409);
  const list = await priya.get(`/patients/${id}/assignments`);
  expect(list.body.assignments).toMatchObject([
    { nurse_id: NURSE.priya, nurse_name: "Priya Reddy" },
  ]);

  // The assignment cannot be ended through a different patient.
  const other = await newPatient(admin);
  expect(
    (await admin.post(`/patients/${other}/assignments/${assignment}/end`)).status
  ).toBe(404);

  const end = `/patients/${id}/assignments/${assignment}/end`;
  expect((await admin.post(end)).status).toBe(200);
  expect((await admin.post(end)).status).toBe(404);
  expect((await priya.get(`/patients/${id}`)).status).toBe(404);
  expect(await auditActions(assignment)).toEqual([
    "assignment.created",
    "assignment.ended",
  ]);
});

it.each([
  ["an inactive nurse", NURSE.inactive],
  ["an administrator", "00000000-0000-4000-8000-000000000001"],
  ["an unknown user", randomUUID()],
])("refuses to assign %s", async (_name, nurse_id) => {
  const id = await newPatient(admin);
  expect(
    (await admin.post(`/patients/${id}/assignments`, { nurse_id })).status
  ).toBe(400);
});

it("keeps administration away from nurses", async () => {
  const id = await newPatient(admin, NURSE.priya);
  const responses = await Promise.all([
    priya.post("/patients", { patient_code: "NOPE", full_name: "No" }),
    priya.patch(`/patients/${id}`, { room_number: "1" }),
    priya.post(`/patients/${id}/assignments`, { nurse_id: NURSE.rahul }),
    priya.post(`/patients/${id}/assignments/${randomUUID()}/end`),
    priya.get("/nurses"),
  ]);
  expect(responses.map((r) => r.status)).toEqual([403, 403, 403, 403, 403]);
});

it("lists only active nurses for assignment", async () => {
  const res = await admin.get("/nurses");
  expect(res.status).toBe(200);
  expect(res.body.nurses.map((n: { id: string }) => n.id).sort()).toEqual([
    NURSE.anjali,
    NURSE.priya,
    NURSE.rahul,
  ]);
  expect(JSON.stringify(res.body)).not.toContain("password");
});
