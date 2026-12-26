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
let priya: Api;
let pid: string;
let noteId: string;

/** Adds a candidate the way the external worker does. */
async function candidate(value: string, key = "drink"): Promise<string> {
  const res = await pool.query(
    `INSERT INTO card_fields
       (patient_id, source_observation_id, field_type, field_key,
        field_value, source_excerpt)
     VALUES ($1, $2, 'preference', $3, $4, 'Prefers tea') RETURNING id`,
    [pid, noteId, key, value]
  );
  return res.rows[0].id;
}

const act = (id: string, action: string, body?: object) =>
  priya.post(`/patients/${pid}/card-fields/${id}/${action}`, body);

const values = async (status: string) =>
  (
    await priya.get(`/patients/${pid}/card-fields?status=${status}`)
  ).body.card_fields.map((f: { field_value: string }) => f.field_value);

beforeAll(async () => {
  admin = api(await tokenFor("admin"));
  priya = api(await tokenFor("priya"));
  pid = await newPatient(admin, NURSE.priya);
  noteId = await newNote(priya, pid);
});

afterAll(async () => {
  await pool.end();
});

it("confirms a candidate, keeping its sources", async () => {
  const id = await candidate("08:00", "wake_time");
  expect(await values("pending")).toContain("08:00");
  const res = await act(id, "confirm");
  expect(res.status).toBe(200);
  expect(res.body.card_field).toMatchObject({
    status: "confirmed",
    confirmed_by: NURSE.priya,
    source_observation_id: noteId,
    source_revision_id: null,
    source_excerpt: "Prefers tea",
  });
  expect(await values("confirmed")).toContain("08:00");
  expect(await auditActions(id)).toEqual(["card_field.confirmed"]);
  expect((await act(id, "reject")).status).toBe(409);
});

it("rejects a candidate", async () => {
  const id = await candidate("Coffee", "snack");
  expect((await act(id, "reject")).body.card_field.status).toBe("rejected");
  expect(await auditActions(id)).toEqual(["card_field.rejected"]);
  expect((await act(id, "confirm")).status).toBe(409);
});

it("replaces a conflicting fact only when it is named explicitly", async () => {
  const tea = await candidate("Tea");
  await act(tea, "confirm");
  const milk = await candidate("Milk", "Drink");

  const pending = await priya.get(
    `/patients/${pid}/card-fields?status=pending`
  );
  expect(
    pending.body.card_fields.find((f: { id: string }) => f.id === milk)
      .conflicting_field
  ).toMatchObject({ id: tea, field_value: "Tea" });

  const blocked = await act(milk, "confirm");
  expect(blocked.status).toBe(409);
  expect(blocked.body.details.conflicting_field.id).toBe(tea);
  expect(await values("confirmed")).toContain("Tea");
  expect((await act(milk, "confirm", { supersedes: milk })).status).toBe(409);

  expect((await act(milk, "confirm", { supersedes: tea })).status).toBe(200);
  const confirmed = await values("confirmed");
  expect(confirmed).toContain("Milk");
  expect(confirmed).not.toContain("Tea");
  expect(await values("superseded")).toEqual(["Tea"]);
  expect(await auditActions(tea)).toEqual([
    "card_field.confirmed",
    "card_field.superseded",
  ]);
});

it("lets only one of two rival candidates win a race", async () => {
  const ids = [await candidate("A", "race"), await candidate("B", "race")];
  const statuses = (
    await Promise.all(ids.map((id) => act(id, "confirm")))
  ).map((r) => r.status);
  expect(statuses.sort()).toEqual([200, 409]);
});

it("hides candidates of another patient and of unassigned patients", async () => {
  const id = await candidate("Secret", "other");
  const other = await newPatient(admin, NURSE.priya);
  expect(
    (await priya.post(`/patients/${other}/card-fields/${id}/confirm`)).status
  ).toBe(404);
  const unassigned = await newPatient(admin);
  expect((await priya.get(`/patients/${unassigned}/card-fields`)).status).toBe(
    404
  );
});

it("defaults to confirmed facts and rejects unknown statuses", async () => {
  const res = await priya.get(`/patients/${pid}/card-fields`);
  expect(
    res.body.card_fields.every(
      (f: { status: string }) => f.status === "confirmed"
    )
  ).toBe(true);
  expect(
    (await priya.get(`/patients/${pid}/card-fields?status=x`)).status
  ).toBe(400);
});

it("keeps audit logs append-only", async () => {
  await expect(pool.query("DELETE FROM audit_logs")).rejects.toThrow(
    "immutable"
  );
  await expect(
    pool.query("UPDATE audit_logs SET action = 'x'")
  ).rejects.toThrow("immutable");
});

it("treats liking and avoiding one food or drink as a conflict", async () => {
  const add = async (type: string, key: string, value: string) => {
    const { rows } = await pool.query(
      `INSERT INTO card_fields
         (patient_id, source_observation_id, field_type, field_key, field_value)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [pid, noteId, type, key, value]
    );
    return rows[0].id as string;
  };
  const likes = await add("preference", "drink_milk", "Likes warm milk");
  expect((await act(likes, "confirm")).status).toBe(200);
  const avoid = await add("avoid", "drink_milk", "Upsets the stomach");
  const rival = {
    id: likes,
    field_type: "preference",
    field_value: "Likes warm milk",
  };

  const pending = await priya.get(`/patients/${pid}/card-fields?status=pending`);
  expect(
    pending.body.card_fields.find((f: { id: string }) => f.id === avoid)
      .conflicting_field
  ).toEqual(rival);
  const blocked = await act(avoid, "confirm");
  expect(blocked.status).toBe(409);
  expect(blocked.body.details.conflicting_field).toEqual(rival);
  expect((await act(avoid, "confirm", { supersedes: likes })).status).toBe(200);
  expect(await values("confirmed")).not.toContain("Likes warm milk");

  // Only food and drink, and only between these two types.
  const unrelated: [string, string][] = [
    ["preference", "activity_chess"],
    ["avoid", "activity_chess"],
    ["care_need", "drink_milk"],
  ];
  for (const [type, key] of unrelated) {
    expect((await act(await add(type, key, "x"), "confirm")).status).toBe(200);
  }
});
