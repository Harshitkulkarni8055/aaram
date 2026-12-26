import { afterAll, beforeAll, expect, it } from "vitest";
import { pool } from "../src/db/pool.js";
import { openPatientScope } from "../src/services/patient-scope.service.js";
import type { AuthUser } from "../src/types/auth.js";
import {
  NURSE,
  api,
  newNote,
  newPatient,
  tokenFor,
  type Api,
} from "./helpers.js";

const user = (id: string): AuthUser => ({
  id,
  full_name: "",
  email: "",
  role: "nurse",
});
const page = { limit: 50, offset: 0 };
let priya: Api;
let pid: string;
let other: string;
let corrected: string;
let revisionId: string;
let foreign: string;

beforeAll(async () => {
  const admin = api(await tokenFor("admin"));
  priya = api(await tokenFor("priya"));
  pid = await newPatient(admin, NURSE.priya);
  other = await newPatient(admin, NURSE.priya);
  await newNote(priya, pid, "Enjoys jasmine tea after lunch.");
  corrected = await newNote(priya, pid, "Enjoys coffee in the morning.");
  const res = await priya.post(
    `/patients/${pid}/observations/${corrected}/revisions`,
    { revised_text: "Enjoys cocoa in the morning." }
  );
  revisionId = res.body.revision.id;
  foreign = await newNote(priya, other, "Enjoys jasmine tea too.");
});

afterAll(async () => {
  await pool.end();
});

it("opens only for users who may access the patient", async () => {
  await expect(
    openPatientScope(user(NURSE.rahul), pid)
  ).rejects.toMatchObject({ status: 404 });
  await expect(
    openPatientScope(user(NURSE.priya), "nope")
  ).rejects.toMatchObject({ status: 400 });
});

it("finds only the scoped patient's notes", async () => {
  const scope = await openPatientScope(user(NURSE.priya), pid);
  const hits = await scope.searchNotes("JASMINE tea", page);
  expect(hits).toHaveLength(1);
  expect(hits[0]).toMatchObject({
    patient_id: pid,
    revision_id: null,
    current_text: "Enjoys jasmine tea after lunch.",
  });
  await expect(scope.getNote(foreign)).rejects.toMatchObject({ status: 404 });
});

it("searches the corrected text and cites its revision", async () => {
  const scope = await openPatientScope(user(NURSE.priya), pid);
  expect(await scope.searchNotes("coffee", page)).toEqual([]);
  expect(await scope.searchNotes("cocoa", page)).toMatchObject([
    { id: corrected, revision_id: revisionId },
  ]);
});

it("accepts search operators and odd input without failing", async () => {
  const scope = await openPatientScope(user(NURSE.priya), pid);
  expect(await scope.searchNotes("jasmine or cocoa", page)).toHaveLength(2);
  expect(await scope.searchNotes("' & | ! (", page)).toEqual([]);
  await expect(scope.searchNotes(" ", page)).rejects.toMatchObject({
    status: 400,
  });
});

it("returns confirmed facts only", async () => {
  await pool.query(
    `INSERT INTO card_fields
       (patient_id, source_observation_id, field_type, field_key, field_value)
     VALUES ($1, $2, 'preference', 'drink', 'Cocoa')`,
    [pid, corrected]
  );
  const scope = await openPatientScope(user(NURSE.priya), pid);
  expect(await scope.listConfirmedFacts(page)).toEqual([]);
});

it("returns pending facts separately, with their source and conflict", async () => {
  const key = "scope_pending";
  await pool.query(
    `INSERT INTO card_fields
       (patient_id, source_observation_id, field_type, field_key, field_value,
        status, confirmed_by, confirmed_at)
     VALUES ($1, $2, 'avoid', $3, 'Noise', 'confirmed', $4, NOW()),
            ($1, $2, 'avoid', $3, 'Light', 'pending', NULL, NULL)`,
    [pid, corrected, key, NURSE.priya]
  );
  const scope = await openPatientScope(user(NURSE.priya), pid);
  const facts = await scope.listPendingFacts(page);
  expect(facts.every((fact) => fact.status === "pending")).toBe(true);
  expect(facts.find((fact) => fact.field_key === key)).toMatchObject({
    patient_id: pid,
    source_observation_id: corrected,
    field_value: "Light",
    conflicting_field: { field_value: "Noise" },
  });
});

it("limits notes and facts to a period, counting its start but not its end", async () => {
  const at = async (observed_at: string) => {
    const res = await priya.post(`/patients/${pid}/observations`, {
      capture_type: "text",
      raw_transcript: `Seen at ${observed_at}`,
      observed_at,
    });
    const id: string = res.body.observation.id;
    await pool.query(
      `INSERT INTO card_fields
         (patient_id, source_observation_id, field_type, field_key, field_value)
       VALUES ($1, $2, 'care_need', $3, 'x')`,
      [pid, id, `period_${id.replaceAll("-", "_")}`]
    );
    return id;
  };
  await at("2026-01-01T07:59:59Z");
  const first = await at("2026-01-01T08:00:00Z");
  const last = await at("2026-01-01T19:59:59Z");
  await at("2026-01-01T20:00:00Z");

  const scope = await openPatientScope(user(NURSE.priya), pid);
  const shift = {
    period_start: "2026-01-01T13:30:00+05:30",
    period_end: "2026-01-01T20:00:00Z",
  };
  const notes = await scope.listNotes(page, shift);
  expect(notes.map((note) => note.id)).toEqual([last, first]);
  const facts = await scope.listPendingFacts(page, shift);
  expect(facts.map((fact) => fact.source_observation_id).sort()).toEqual(
    [first, last].sort()
  );
  expect(await scope.listConfirmedFacts(page, shift)).toEqual([]);

  await expect(
    scope.listNotes(page, {
      period_start: shift.period_end,
      period_end: shift.period_start,
    })
  ).rejects.toMatchObject({ status: 400 });
});

it("includes notes saved or corrected in a period, however old they are", async () => {
  const old = "2026-02-01T08:00:00.000Z";
  const add = async (text: string, savedNow: boolean) => {
    const res = await priya.post(`/patients/${pid}/observations`, {
      capture_type: "text",
      raw_transcript: text,
      observed_at: old,
    });
    const id: string = res.body.observation.id;
    if (!savedNow) {
      await pool.query("UPDATE observations SET created_at = $2 WHERE id = $1", [
        id,
        old,
      ]);
    }
    await pool.query(
      `INSERT INTO card_fields
         (patient_id, source_observation_id, field_type, field_key, field_value)
       VALUES ($1, $2, 'care_need', $3, 'x')`,
      [pid, id, `late_${id.replaceAll("-", "_")}`]
    );
    return id;
  };
  const late = await add("Late entry.", true);
  const fixed = await add("Corrected later.", false);
  const untouched = await add("Untouched.", false);
  await priya.post(`/patients/${pid}/observations/${fixed}/revisions`, {
    revised_text: "Corrected now.",
  });

  const hour = 60 * 60 * 1000;
  const shift = {
    period_start: new Date(Date.now() - hour).toISOString(),
    period_end: new Date(Date.now() + hour).toISOString(),
  };
  const scope = await openPatientScope(user(NURSE.priya), pid);
  const notes = await scope.listNotes(page, shift);
  const ids = notes.map((note) => note.id);
  expect(ids).toEqual(expect.arrayContaining([late, fixed]));
  expect(ids).not.toContain(untouched);
  const entry = notes.find((note) => note.id === late)!;
  expect(entry.observed_at.toISOString()).toBe(old);
  expect(entry.created_at.getTime()).toBeGreaterThan(Date.now() - hour);

  const facts = await scope.listPendingFacts(page, shift);
  const sources = facts.map((fact) => fact.source_observation_id);
  expect(sources).toEqual(expect.arrayContaining([late, fixed]));
  expect(sources).not.toContain(untouched);
});

it("returns rejected facts separately, tied to their note", async () => {
  const note = await newNote(priya, pid, "Allergic to dust, likes tea.");
  const { rows } = await pool.query(
    `INSERT INTO card_fields
       (patient_id, source_observation_id, field_type, field_key, field_value)
     VALUES ($1, $2, 'medical_flag', 'allergy_dust', 'Dust') RETURNING id`,
    [pid, note]
  );
  const { id } = rows[0];
  await priya.post(`/patients/${pid}/card-fields/${id}/reject`);
  const scope = await openPatientScope(user(NURSE.priya), pid);
  expect(await scope.listRejectedFacts(page)).toMatchObject([
    { id, source_observation_id: note, status: "rejected" },
  ]);
  const pending = await scope.listPendingFacts(page);
  expect(pending.map((fact) => fact.id)).not.toContain(id);
  const past = {
    period_start: "2026-01-01T08:00:00Z",
    period_end: "2026-01-01T20:00:00Z",
  };
  expect(await scope.listRejectedFacts(page, past)).toEqual([]);
});
