import { afterAll, beforeAll, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { tokenFor } from "./helpers.js";

const patient = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;
const tokens: Record<string, string> = {};

const getPatient = (user: string, id: string) =>
  request(app)
    .get(`/api/v1/patients/${id}`)
    .set("Authorization", `Bearer ${tokens[user]}`);

beforeAll(async () => {
  for (const user of ["admin", "anjali", "rahul"]) {
    tokens[user] = await tokenFor(user);
  }
});

afterAll(async () => {
  await pool.end();
});

it("requires authentication", async () => {
  const res = await request(app).get(`/api/v1/patients/${patient(1)}`);
  expect(res.status).toBe(401);
});

it("lets a nurse read an assigned patient, with an unshifted birth date", async () => {
  const res = await getPatient("anjali", patient(1));
  expect(res.status).toBe(200);
  expect(res.headers["cache-control"]).toBe("no-store");
  expect(res.body.patient).toMatchObject({
    id: patient(1),
    patient_code: "P001",
    date_of_birth: "1948-05-12",
  });
});

it.each([
  ["never assigned", "anjali", patient(4)],
  ["whose assignment has ended", "rahul", patient(2)],
  ["who is inactive", "anjali", patient(6)],
  ["who does not exist", "anjali", patient(9)],
])("hides a patient %s from the nurse", async (_name, user, id) => {
  const res = await getPatient(user, id);
  expect(res.status).toBe(404);
  expect(res.body).toEqual({ error: "Patient not found or unavailable" });
});

it("lets an admin read an unassigned patient", async () => {
  expect((await getPatient("admin", patient(4))).status).toBe(200);
});

it.each(["not-a-uuid", "%E0%A4%A"])("rejects patient ID %s", async (id) => {
  expect((await getPatient("anjali", id)).status).toBe(400);
});

it.each([
  ["anjali", ["P001", "P002", "P003"]],
  ["rahul", ["P001", "P005"]],
  ["admin", ["P001", "P002", "P003", "P004", "P005"]],
])("lists only the active patients %s may access", async (user, codes) => {
  const res = await request(app)
    .get("/api/v1/patients")
    .set("Authorization", `Bearer ${tokens[user]}`);
  expect(res.status).toBe(200);
  expect(res.headers["cache-control"]).toBe("no-store");
  expect(
    res.body.patients
      .map((p: { patient_code: string }) => p.patient_code)
      .filter((code: string) => /^P00[1-6]$/.test(code))
      .sort()
  ).toEqual(codes);
});

it("requires authentication to list patients", async () => {
  expect((await request(app).get("/api/v1/patients")).status).toBe(401);
});
