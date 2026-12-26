import { afterAll, beforeAll, expect, it } from "vitest";
import { pool } from "../src/db/pool.js";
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
let anjali: Api;
let priya: Api;
let rahul: Api;
let pid: string;
let noteId: string;

const draft = (extra: object = {}) => ({
  period_start: "2026-01-01T08:00:00Z",
  period_end: "2026-01-01T20:00:00Z",
  summary: "Quiet shift.",
  source_observation_ids: [noteId],
  ...extra,
});

const create = async (extra: object = {}): Promise<string> =>
  (await anjali.post(`/patients/${pid}/handovers`, draft(extra))).body.handover
    .id;

const act = (who: Api, id: string, action: string, patient = pid) =>
  who.post(`/patients/${patient}/handovers/${id}/${action}`);

beforeAll(async () => {
  const tokens = await Promise.all(
    ["admin", "anjali", "priya", "rahul"].map(tokenFor)
  );
  [admin, anjali, priya, rahul] = tokens.map(api) as [Api, Api, Api, Api];
  pid = await newPatient(admin, NURSE.anjali, NURSE.priya, NURSE.rahul);
  noteId = await newNote(anjali, pid);
});

afterAll(async () => {
  await pool.end();
});

it("moves a handover from draft to acknowledged by the right nurses", async () => {
  const res = await anjali.post(
    `/patients/${pid}/handovers`,
    draft({ incoming_nurse_id: NURSE.priya })
  );
  expect(res.status).toBe(201);
  expect(res.body.handover).toMatchObject({
    status: "draft",
    outgoing_nurse_id: NURSE.anjali,
    incoming_nurse_id: NURSE.priya,
    source_observation_ids: [noteId],
    items: [],
  });
  const { id } = res.body.handover;

  expect((await act(priya, id, "acknowledge")).status).toBe(409);
  expect((await act(priya, id, "confirm")).status).toBe(403);
  expect((await act(anjali, id, "confirm")).body.handover.status).toBe(
    "confirmed"
  );
  expect((await act(anjali, id, "confirm")).status).toBe(409);
  expect((await act(rahul, id, "acknowledge")).status).toBe(403);
  expect((await act(anjali, id, "acknowledge")).status).toBe(403);
  const done = await act(priya, id, "acknowledge");
  expect(done.body.handover.status).toBe("acknowledged");
  expect(done.body.handover.acknowledged_at).not.toBeNull();
  expect((await act(priya, id, "acknowledge")).status).toBe(409);

  expect(await auditActions(id)).toEqual([
    "handover.created",
    "handover.confirmed",
    "handover.acknowledged",
  ]);
  const one = await priya.get(`/patients/${pid}/handovers/${id}`);
  expect(one.body.handover.source_observation_ids).toEqual([noteId]);
  const list = await priya.get(`/patients/${pid}/handovers?limit=100`);
  expect(list.body.handovers.map((h: { id: string }) => h.id)).toContain(id);
});

it("records whoever acknowledges when no incoming nurse was named", async () => {
  const id = await create();
  await act(anjali, id, "confirm");
  expect((await act(anjali, id, "acknowledge")).status).toBe(403);
  const res = await act(rahul, id, "acknowledge");
  expect(res.body.handover.incoming_nurse_id).toBe(NURSE.rahul);
});

it("refuses sources from another patient, in the API and the database", async () => {
  const other = await newPatient(admin, NURSE.anjali);
  const foreign = await newNote(anjali, other);
  const res = await anjali.post(
    `/patients/${pid}/handovers`,
    draft({ source_observation_ids: [noteId, foreign] })
  );
  expect(res.status).toBe(400);

  const id = await create();
  for (const patient of [pid, other]) {
    await expect(
      pool.query(
        `INSERT INTO handover_sources (handover_id, observation_id, patient_id)
         VALUES ($1, $2, $3)`,
        [id, foreign, patient]
      )
    ).rejects.toMatchObject({ code: "23503" });
  }
  expect((await act(anjali, id, "confirm", other)).status).toBe(404);
});

it.each([
  ["a reversed period", { period_end: "2025-12-31T00:00:00Z" }],
  ["a blank summary", { summary: " " }],
  ["missing sources", { source_observation_ids: undefined }],
  ["oneself as incoming nurse", { incoming_nurse_id: NURSE.anjali }],
  ["an inactive incoming nurse", { incoming_nurse_id: NURSE.inactive }],
])("rejects %s", async (_name, extra) => {
  expect(
    (await anjali.post(`/patients/${pid}/handovers`, draft(extra))).status
  ).toBe(400);
});

it("rejects an incoming nurse without access to the patient", async () => {
  const other = await newPatient(admin, NURSE.anjali);
  const res = await anjali.post(
    `/patients/${other}/handovers`,
    draft({ source_observation_ids: [], incoming_nurse_id: NURSE.priya })
  );
  expect(res.status).toBe(400);
});

it("does not let an administrator hand over a shift", async () => {
  expect(
    (await admin.post(`/patients/${pid}/handovers`, draft())).status
  ).toBe(403);
});
