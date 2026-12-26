import { randomBytes } from "node:crypto";
import request from "supertest";
import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";

// Login attempts persist in the database, so each file uses its own client IP.
app.set("trust proxy", true);

export const randomIp = () =>
  `fd00:${randomBytes(6).toString("hex").match(/.{4}/g)!.join(":")}::1`;

export const testIp = randomIp();

export const login = (email: string, password: string) =>
  request(app)
    .post("/api/v1/auth/login")
    .set("X-Forwarded-For", testIp)
    .send({ email, password });

export async function tokenFor(user: string): Promise<string> {
  const res = await login(`${user}@aaram.test`, "AaramDemo@123");
  return res.body.token;
}

export function api(token: string) {
  const send =
    (method: "get" | "post" | "patch" | "put") => (path: string, body?: object) =>
      request(app)
        [method](`/api/v1${path}`)
        .set("Authorization", `Bearer ${token}`)
        .send(body);
  return { get: send("get"), post: send("post"), patch: send("patch"), put: send("put") };
}

export type Api = ReturnType<typeof api>;

export const NURSE = {
  anjali: "00000000-0000-4000-8000-000000000002",
  priya: "00000000-0000-4000-8000-000000000003",
  rahul: "00000000-0000-4000-8000-000000000004",
  inactive: "00000000-0000-4000-8000-000000000005",
};

/** Creates a patient of its own for a test, assigned to the given nurses. */
export async function newPatient(
  admin: Api,
  ...nurseIds: string[]
): Promise<string> {
  const res = await admin.post("/patients", {
    patient_code: `T-${randomBytes(5).toString("hex").toUpperCase()}`,
    full_name: "Test Patient",
  });
  const id = res.body.patient.id;
  for (const nurse_id of nurseIds) {
    await admin.post(`/patients/${id}/assignments`, { nurse_id });
  }
  return id;
}

export async function newNote(
  nurse: Api,
  patientId: string,
  raw_transcript = "Prefers tea."
): Promise<string> {
  const res = await nurse.post(`/patients/${patientId}/observations`, {
    capture_type: "text",
    raw_transcript,
  });
  return res.body.observation.id;
}

export async function auditActions(entityId: string): Promise<string[]> {
  const result = await pool.query(
    "SELECT action FROM audit_logs WHERE entity_id = $1 ORDER BY created_at",
    [entityId]
  );
  return result.rows.map((row) => row.action);
}
