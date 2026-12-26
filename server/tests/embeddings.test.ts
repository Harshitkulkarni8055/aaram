import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "../src/db/pool.js";
import {
  listNotesToEmbed,
  saveNoteEmbedding,
} from "../src/services/embedding.service.js";
import { openPatientScope } from "../src/services/patient-scope.service.js";
import type { AuthUser } from "../src/types/auth.js";
import { NURSE, api, newNote, newPatient, tokenFor, type Api } from "./helpers.js";

const { rowCount: hasVector } = await pool.query(
  "SELECT 1 FROM pg_extension WHERE extname = 'vector'"
);
const model = "test-embedder";
const page = { limit: 50, offset: 0 };
const nurse: AuthUser = {
  id: NURSE.priya,
  full_name: "",
  email: "",
  role: "nurse",
};

/** A vector pointing mostly along one axis. */
const along = (axis: number, tilt = 0) =>
  Array.from({ length: 768 }, (_, i) => (i === axis ? 1 : i === 0 ? tilt : 0));

afterAll(async () => {
  await pool.end();
});

describe.skipIf(!hasVector)("note embeddings (needs pgvector)", () => {
  let priya: Api;
  let pid: string;
  let other: string;

  const save = (
    observation_id: string,
    embedding: number[],
    extra: object = {}
  ) => saveNoteEmbedding({ observation_id, revision_id: null, model, embedding, ...extra });

  const correct = async (note: string): Promise<string> =>
    (
      await priya.post(`/patients/${pid}/observations/${note}/revisions`, {
        revised_text: `Corrected ${randomUUID()}`,
      })
    ).body.revision.id;

  beforeAll(async () => {
    const admin = api(await tokenFor("admin"));
    priya = api(await tokenFor("priya"));
    pid = await newPatient(admin, NURSE.priya);
    other = await newPatient(admin, NURSE.priya);
  });

  it("stores one row per version and model, even when retried at once", async () => {
    const note = await newNote(priya, pid);
    const saved = await Promise.all([
      save(note, along(1)),
      save(note, along(1)),
      save(note, along(1)),
    ]);
    expect(saved.filter(Boolean)).toHaveLength(1);
    expect(await save(note, along(1), { model: "another" })).toBe(true);
    const revision_id = await correct(note);
    expect(await save(note, along(2), { revision_id })).toBe(true);
    expect(await save(note, along(2), { revision_id })).toBe(false);
    const { rows } = await pool.query(
      "SELECT patient_id FROM note_embeddings WHERE observation_id = $1",
      [note]
    );
    expect(rows).toEqual(Array(3).fill({ patient_id: pid }));
  });

  it("rejects unusable vectors and unknown versions", async () => {
    const note = await newNote(priya, pid);
    for (const bad of [
      along(1).slice(1),
      Array(768).fill(0),
      Object.assign(along(1), { 5: NaN }),
      Object.assign(along(1), { 5: 1e39 }),
    ]) {
      await expect(save(note, bad)).rejects.toMatchObject({ status: 400 });
    }
    const revision_id = await correct(await newNote(priya, pid));
    await expect(save(randomUUID(), along(1))).rejects.toMatchObject({
      status: 404,
    });
    await expect(save(note, along(1), { revision_id })).rejects.toMatchObject({
      status: 404,
    });
  });

  it("lists current versions that still need a vector", async () => {
    const mine = { model: `list-${randomUUID()}` };
    const note = await newNote(priya, pid, "Needs embedding.");
    const find = async () =>
      (await listNotesToEmbed(mine.model, 100)).find(
        (item) => item.observation_id === note
      );
    expect(await find()).toEqual({
      observation_id: note,
      revision_id: null,
      text: "Needs embedding.",
      language: "en",
    });
    await save(note, along(1), mine);
    expect(await find()).toBeUndefined();
    const revision_id = await correct(note);
    expect(await find()).toMatchObject({ revision_id });
  });

  it("finds the closest current notes of one patient", async () => {
    const mine = { model: `search-${randomUUID()}` };
    const near = await newNote(priya, pid, "Near.");
    const far = await newNote(priya, pid, "Far.");
    const outdated = await newNote(priya, pid, "Outdated.");
    const foreign = await newNote(priya, other, "Foreign.");
    await save(near, along(3), mine);
    await save(far, along(4, 0.5), mine);
    await save(outdated, along(3), mine);
    await save(foreign, along(3), mine);
    await correct(outdated);

    const scope = await openPatientScope(nurse, pid);
    const hits = await scope.searchSimilarNotes(mine.model, along(3), page);
    expect(hits.map((hit) => hit.id)).toEqual([near, far]);
    expect(hits[0]).toMatchObject({ current_text: "Near.", distance: 0 });
    expect(hits[1]!.distance).toBeCloseTo(1);
    expect(await scope.searchSimilarNotes("unused", along(3), page)).toEqual([]);
    await expect(
      scope.searchSimilarNotes(mine.model, [1], page)
    ).rejects.toMatchObject({ status: 400 });
  });
});
