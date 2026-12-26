import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { pool } from "../src/db/pool.js";
import { embedMissingNotes } from "../src/rag/embed.js";
import { extractFacts } from "../src/rag/extract.js";
import { processJobs } from "../src/rag/jobs.js";
import { CutOffError } from "../src/rag/provider.js";
import { NURSE, api, newNote, newPatient, tokenFor, type Api } from "./helpers.js";

// Its own queue. Set before the first query, which is when pg reads it.
process.env.PGOPTIONS += "_worker";

const { rowCount: hasVector } = await pool.query(
  "SELECT 1 FROM pg_extension WHERE extname = 'vector'"
);

let admin: Api;
let priya: Api;
let pid: string;

const fact = (type: string, key: string, value: string, quote = value) => ({ type, key, value, quote });
const says = (...facts: object[]) => async () => JSON.stringify({ facts });
const noteIn = (user: string): string => JSON.parse(user).note;

beforeAll(async () => {
  admin = api(await tokenFor("admin"));
  priya = api(await tokenFor("priya"));
});
beforeEach(async () => {
  // Each test sees only its own jobs.
  await pool.query(
    `UPDATE processing_jobs SET status = 'completed', lease_token = NULL, lease_expires_at = NULL`
  );
  pid = await newPatient(admin, NURSE.priya);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  await pool.end();
});

const jobOf = async (note: string) =>
  (
    await pool.query(
      "SELECT status, attempts, error_message FROM processing_jobs WHERE observation_id = $1",
      [note]
    )
  ).rows[0];
const factsOf = async (note: string) =>
  (
    await pool.query(
      `SELECT field_type, field_key, field_value, status FROM card_fields
       WHERE source_observation_id = $1 ORDER BY field_key`,
      [note]
    )
  ).rows;
const makeDue = () => pool.query("UPDATE processing_jobs SET available_at = NOW() WHERE status = 'pending'");

describe("extractFacts", () => {
  const keep = async (note: string, ...facts: object[]) =>
    (await extractFacts(note, says(...facts))).candidates.map((c) => c.field_key);

  it("keeps only the agreed keys", async () => {
    const note = "Likes milk.";
    expect(
      await keep(
        note,
        fact("preference", "drink_milk", "Likes milk"),
        fact("preference", "drink_", "Likes milk"),
        fact("preference", "tea_coffee", "Likes milk"),
        fact("avoid", "bedtime_drink", "Likes milk"),
        fact("preference", "drink_Milk", "Likes milk"),
        fact("constructor", "drink_milk", "Likes milk")
      )
    ).toEqual(["drink_milk"]);
  });

  it("refuses invented quotes and numbers, and a medicine without its dose", async () => {
    const note = "Insulin 10 units at night.\n  Allergic to dust.";
    expect(
      await keep(
        note,
        fact("medical_flag", "medication_a", "10 units at night", "Insulin 10 units at night"),
        fact("medical_flag", "medication_b", "50 units", "Insulin 10 units"),
        fact("medical_flag", "medication_c", "Takes insulin", "Insulin 10 units"),
        fact("medical_flag", "allergy_dust", "Allergic to dust", "night. Allergic to dust"),
        fact("medical_flag", "allergy_milk", "Allergic to milk", "Allergic to milk")
      )
    ).toEqual(["medication_a", "allergy_dust"]);
    expect(
      await keep("इंसुलिन १० यूनिट", fact("medical_flag", "medication_insulin", "10 units", "इंसुलिन १० यूनिट"))
    ).toEqual(["medication_insulin"]);
  });

  it("refuses a medicine whose quote leaves out the dose", async () => {
    const insulin = (value: string, quote: string) => fact("medical_flag", "medication_insulin", value, quote);
    const kept = ["medication_insulin"];
    const dose = "Slept well. Insulin 10 units at night. Walks slowly.";
    expect(await keep(dose, insulin("Takes insulin", "Insulin"))).toEqual([]);
    expect(await keep(dose, insulin("Takes insulin", "well. Insulin"))).toEqual([]);
    expect(await keep("इंसुलिन १० यूनिट।", insulin("Takes insulin", "इंसुलिन"))).toEqual([]);
    expect(await keep(dose, insulin("10 units at night", "Insulin 10 units at night"))).toEqual(kept);
    // Another sentence's number is not this medicine's dose.
    expect(await keep("Takes insulin. Room 104.", insulin("Takes insulin", "Takes insulin"))).toEqual(kept);
    expect(await keep("Takes insulin\nRoom 104", insulin("Takes insulin", "Takes insulin"))).toEqual(kept);
  });

  it("refuses a quote that cuts a number short", async () => {
    const insulin = (value: string, quote: string) => fact("medical_flag", "medication_insulin", value, quote);
    for (const [note, value, quote] of [
      ["Insulin 10 units at night.", "1 unit", "Insulin 1"],
      ["Insulin 10 units at night.", "0 units at night", "0 units at night"],
      ["Insulin 2.5 units.", "2 units", "Insulin 2"],
      ["Insulin 2.5 units.", "5 units", "5 units"],
      ["Insulin 10-12 units.", "10 units", "Insulin 10"],
      ["इंसुलिन १० यूनिट", "1 unit", "इंसुलिन १"],
    ]) {
      expect(await keep(note, insulin(value, quote)), quote).toEqual([]);
    }
    // A whole match later in the note counts.
    expect(await keep("Insulin 10 at night, insulin 1 at noon.", insulin("1", "nsulin 1"))).toEqual([
      "medication_insulin",
    ]);
  });

  it("reads a note in halves when the reply is cut off", async () => {
    const { candidates } = await extractFacts("Likes tea. Likes milk. Likes eggs.", async (_rules, user) => {
      const note = noteIn(user);
      if (note.split(".").length > 2) throw new CutOffError();
      const name = note.match(/Likes (\w+)/)![1];
      return JSON.stringify({ facts: [fact("preference", `food_${name}`, `Likes ${name}`)] });
    });
    expect(candidates.map((c) => c.field_key)).toEqual(["food_tea", "food_milk", "food_eggs"]);
    const always = async () => {
      throw new CutOffError();
    };
    await expect(extractFacts("Likes tea.", always)).rejects.toThrow(/cut off/);
  });
});

describe("processJobs", () => {
  it("stores facts as pending, and finishes a note that has none", async () => {
    const tea = await newNote(priya, pid, "Likes tea.");
    const slept = await newNote(priya, pid, "Slept.");
    const count = await processJobs(async (_rules, user) =>
      noteIn(user).includes("tea")
        ? JSON.stringify({ facts: [fact("preference", "drink_tea", "Likes tea")] })
        : '{"facts":[]}'
    );
    expect(count).toBe(2);
    expect(await factsOf(tea)).toEqual([
      { field_type: "preference", field_key: "drink_tea", field_value: "Likes tea", status: "pending" },
    ]);
    expect(await factsOf(slept)).toEqual([]);
    expect((await jobOf(tea)).status).toBe("completed");
    expect((await jobOf(slept)).status).toBe("completed");
    expect(await processJobs(says())).toBe(0);
  });

  it("retries a failure without storing note text, and does not hold up other notes", async () => {
    const bad = await newNote(priya, pid, "Secret words.");
    const good = await newNote(priya, pid, "Likes tea.");
    await processJobs(async (_rules, user) => {
      if (noteIn(user).includes("Secret")) return "Secret words are fine.";
      return JSON.stringify({ facts: [fact("preference", "drink_tea", "Likes tea")] });
    });
    expect(await jobOf(bad)).toMatchObject({ status: "pending", attempts: 1 });
    expect((await jobOf(bad)).error_message).not.toMatch(/Secret/);
    expect(await factsOf(good)).toHaveLength(1);
  });

  it("retries when a fact fails a check, then keeps the good ones", async () => {
    const note = await newNote(priya, pid, "Likes tea.");
    const reply = says(fact("preference", "drink_tea", "Likes tea"), fact("preference", "unknown", "Likes tea"));
    for (const attempts of [1, 2]) {
      await processJobs(reply);
      expect(await jobOf(note)).toMatchObject({ status: "pending", attempts });
      expect(await factsOf(note)).toEqual([]);
      await makeDue();
    }
    await processJobs(reply);
    expect((await jobOf(note)).status).toBe("completed");
    expect(await factsOf(note)).toHaveLength(1);
    expect(console.error).toHaveBeenLastCalledWith(expect.stringMatching(/^Job \S+: 1 suggested facts dropped$/));
  });

  it("fails rather than finishes when every fact was refused", async () => {
    const note = await newNote(priya, pid, "Likes tea.");
    for (let i = 0; i < 3; i++) {
      await processJobs(says(fact("preference", "unknown", "Likes tea")));
      await makeDue();
    }
    expect((await jobOf(note)).status).toBe("failed");
  });
});

describe.skipIf(!hasVector)("embedMissingNotes", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("throws when the only notes left cannot be embedded, so the worker waits", async () => {
    for (const name of ["AI_URL", "AI_MODEL", "AI_KEY"]) vi.stubEnv(name, "http://ai.test");
    const service = vi.fn(async (_url: string, init: RequestInit) => {
      const input: string[] = JSON.parse(init.body as string).input;
      if (input.some((text) => text.includes("Unreadable"))) return new Response("", { status: 400 });
      return Response.json({
        data: input.map((_, index) => ({ index, embedding: Array(768).fill(1) })),
      });
    });
    vi.stubGlobal("fetch", service);
    await embedMissingNotes(); // notes from earlier tests
    expect(await embedMissingNotes()).toBe(0);

    await newNote(priya, pid, "Unreadable.");
    await newNote(priya, pid, "Likes tea.");
    expect(await embedMissingNotes()).toBe(1);
    service.mockClear();
    await expect(embedMissingNotes()).rejects.toThrow(/could not be embedded/);
    expect(service).toHaveBeenCalledTimes(2);
  });
});
