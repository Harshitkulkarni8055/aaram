import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { pool } from "../src/db/pool.js";
import { answerQuestion } from "../src/rag/answer.js";
import { embedMissingNotes } from "../src/rag/embed.js";
import { generateHandover } from "../src/rag/handover.js";
import { callModel, CutOffError } from "../src/rag/provider.js";
import { retrievePatientMemory } from "../src/rag/retrieve.js";
import { saveGeneratedHandover } from "../src/services/automation.service.js";
import { openPatientScope, type PatientScope } from "../src/services/patient-scope.service.js";
import type { AuthUser } from "../src/types/auth.js";
import { NURSE, api, newNote, newPatient, tokenFor, type Api } from "./helpers.js";

const { rowCount: hasVector } = await pool.query(
  "SELECT 1 FROM pg_extension WHERE extname = 'vector'"
);
const nurse: AuthUser = { id: NURSE.priya, full_name: "", email: "", role: "nurse" };
const HOUR = 3_600_000;
const at = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString();
const shift = { period_start: at(-8), period_end: at(1) };

let admin: Api;
let priya: Api;
let pid: string;
let scope: PatientScope;
/** What the fake AI service does; by default it is down. */
let service: (url: string, body: any) => Response;

beforeAll(async () => {
  admin = api(await tokenFor("admin"));
  priya = api(await tokenFor("priya"));
});
beforeEach(async () => {
  pid = await newPatient(admin, NURSE.priya);
  scope = await openPatientScope(nurse, pid);
  service = () => new Response("patient text", { status: 503 });
  vi.stubEnv("AI_URL", "http://ai.test");
  vi.stubEnv("AI_MODEL", "fake");
  vi.stubEnv("AI_KEY", "test-key");
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) =>
    service(url, JSON.parse(init.body as string))
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
afterAll(async () => {
  await pool.end();
});

async function addFact(
  note: string,
  status: "confirmed" | "pending" | "rejected",
  value: string,
  key = `topic_${randomUUID().slice(0, 8)}`,
  patient = pid
) {
  const confirmed = status === "confirmed";
  await pool.query(
    `INSERT INTO card_fields (patient_id, source_observation_id, field_type, field_key,
                              field_value, status, confirmed_by, confirmed_at)
     VALUES ($1, $2, 'preference', $3, $4, $5, $6, $7)`,
    [patient, note, key, value, status, confirmed ? NURSE.priya : null, confirmed ? new Date() : null]
  );
}
const correct = (note: string, revised_text: string) =>
  priya.post(`/patients/${pid}/observations/${note}/revisions`, { revised_text });

const says = (reply: unknown) => async () =>
  typeof reply === "string" ? reply : JSON.stringify(reply);

/** Answers from the notes whose text matches, using the short IDs it was given. */
const answersFrom = (pattern: RegExp) => async (_rules: string, user: string) => {
  const notes: { sourceId: string; text: string }[] = JSON.parse(user).notes;
  const sourceIds = notes.filter((n) => pattern.test(n.text)).map((n) => n.sourceId);
  return `Here:\n${JSON.stringify({ answer: "Yes.", sourceIds, enoughInformation: true })}`;
};

describe("answerQuestion", () => {
  it("answers with the note, its version, author and time", async () => {
    const note = await newNote(priya, pid, "Likes coffee.");
    const revision = (await correct(note, "Likes ginger tea.")).body.revision.id;
    const result = await answerQuestion(scope, "Does she like tea?", answersFrom(/ginger/));
    expect(result.enoughInformation).toBe(true);
    expect(result.citations).toMatchObject([
      { sourceId: note, revisionId: revision, text: "Likes ginger tea.", status: "unconfirmed" },
    ]);
    expect(result.citations[0].authorName).toMatch(/\w/);
    expect(result.citations[0].recordedAt).toBeInstanceOf(Date);
  });

  it("never sends or cites another patient's notes", async () => {
    const other = await newPatient(admin, NURSE.priya);
    const secret = await newNote(priya, other, "Allergic to penicillin.");
    await addFact(secret, "confirmed", "Penicillin", undefined, other);
    await newNote(priya, pid, "Asked about penicillin.");
    let sent = "";
    await answerQuestion(scope, "penicillin allergic?", (rules, user) => {
      sent = user;
      return answersFrom(/./)(rules, user);
    });
    expect(sent).toContain("Asked about");
    expect(sent).not.toContain("Allergic to");
  });

  it("warns only when a cited note is not fully confirmed", async () => {
    const note = await newNote(priya, pid, "Likes tea.");
    const ask = () => answerQuestion(scope, "tea?", answersFrom(/tea/i));
    expect((await ask()).usesUnconfirmed).toBe(true);
    await addFact(note, "confirmed", "Tea");
    expect((await ask()).usesUnconfirmed).toBe(false);
    await addFact(note, "rejected", "Milk");
    expect((await ask()).usesUnconfirmed).toBe(true);
  });

  it("treats a confirmed fact as unconfirmed once its note is corrected", async () => {
    const note = await newNote(priya, pid, "Likes tea.");
    await addFact(note, "confirmed", "Tea");
    await correct(note, "Does not like tea.");
    const { evidence } = await retrievePatientMemory(scope, "tea?");
    expect(evidence.map((e) => e.status)).toEqual(["unconfirmed", "unconfirmed"]);
  });

  it("tells the AI which values were rejected", async () => {
    await addFact(await newNote(priya, pid, "Takes 50 mg."), "rejected", "50 mg", "dose");
    let sent = "";
    await answerQuestion(scope, "50 mg?", (rules, user) => {
      sent = user;
      return answersFrom(/./)(rules, user);
    });
    expect(JSON.parse(sent).notes[0].rejected).toEqual(["dose: 50 mg"]);
  });

  it("gives the AI Indian time, so a note from 1 am has the right date", async () => {
    await priya.post(`/patients/${pid}/observations`, {
      capture_type: "text",
      raw_transcript: "Fell tonight.",
      observed_at: "2026-01-06T01:00:00+05:30",
    });
    let sent = "";
    const { citations } = await answerQuestion(scope, "fell?", (rules, user) => {
      sent = user;
      return answersFrom(/Fell/)(rules, user);
    });
    expect(JSON.parse(sent).notes[0].recordedAt).toBe("2026-01-06T01:00:00+05:30");
    expect(citations[0].recordedAt.toISOString()).toBe("2026-01-05T19:30:00.000Z");
  });

  it("shows both sides of a disagreement, but only when it is about a cited note", async () => {
    const milk = await newNote(priya, pid, "Likes milk.");
    const water = await newNote(priya, pid, "Asked for water.");
    await newNote(priya, pid, "Walks slowly.");
    await addFact(milk, "confirmed", "Milk", "bedtime_drink");
    await addFact(water, "pending", "Water", "bedtime_drink");
    const drink = await answerQuestion(scope, "milk?", answersFrom(/milk/i));
    expect(drink.conflicts).toMatchObject([
      { sourceIds: [milk, water], texts: ["bedtime drink (preference): Milk", "bedtime drink (preference): Water"] },
    ]);
    expect((await answerQuestion(scope, "walks?", answersFrom(/Walks/))).conflicts).toEqual([]);
  });

  it("says there is not enough information only when the AI does", async () => {
    await newNote(priya, pid, "Likes tea.");
    for (const reply of [
      { answer: "Maybe.", sourceIds: ["n1"], enoughInformation: false },
      { answer: "", sourceIds: [], enoughInformation: false },
    ]) {
      const result = await answerQuestion(scope, "tea?", says(reply));
      expect(result).toMatchObject({ enoughInformation: false, citations: [] });
    }
    for (const reply of [
      "She is fine.",
      "",
      '{"answer": "She is allergic to", "sourceIds": ["n1"',
      { answer: "Yes.", sourceIds: ["n1"] },
      { answer: "Yes.", sourceIds: [], enoughInformation: true },
      { answer: "Yes.", sourceIds: ["n1", "n9"], enoughInformation: true },
    ]) {
      await expect(answerQuestion(scope, "tea?", says(reply))).rejects.toThrow(/^The AI/);
    }
  });

  it("throws when the AI service fails, and does not call it without notes", async () => {
    const unused = vi.fn();
    expect((await answerQuestion(scope, "tea?", unused)).enoughInformation).toBe(false);
    expect(unused).not.toHaveBeenCalled();
    await newNote(priya, pid, "Likes tea.");
    await expect(answerQuestion(scope, "tea?")).rejects.toThrow(/503/);
  });

  it("tries once more when a reply is cut off", async () => {
    await newNote(priya, pid, "Likes tea.");
    const generate = vi.fn(answersFrom(/tea/)).mockRejectedValueOnce(new CutOffError());
    expect((await answerQuestion(scope, "tea?", generate)).enoughInformation).toBe(true);
    generate.mockClear().mockRejectedValue(new CutOffError());
    await expect(answerQuestion(scope, "tea?", generate)).rejects.toThrow(/cut off/);
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it("handles odd questions", async () => {
    await newNote(priya, pid, "Likes tea.");
    for (const question of ["", "   ", "'; DROP TABLE users; --", "\"-( or", "tea ".repeat(500), "చాయ్?"]) {
      await expect(retrievePatientMemory(scope, question)).resolves.toBeDefined();
    }
  });

  it.skipIf(!hasVector)("finds a note by meaning when no word matches", async () => {
    const note = await newNote(priya, pid, "రాత్రి గదిలో లైట్ ఉండాలి.");
    await newNote(priya, pid, "Likes tea.");
    const find = async () =>
      (await retrievePatientMemory(scope, "Should it be dark?")).evidence.map((e) => e.sourceId);
    expect(await find()).toEqual([]);
    // The Telugu note and the question point one way, everything else another.
    service = (_url, { input }) =>
      Response.json({
        data: input
          .map((text: string, index: number) => ({
            index,
            embedding: Array.from({ length: 768 }, (_, i) =>
              Number(i === (/లైట్|dark/.test(text) ? 0 : 1))
            ),
          }))
          .reverse(),
      });
    expect(await embedMissingNotes()).toBeGreaterThanOrEqual(2);
    expect((await find())[0]).toBe(note);
  });
});

describe.skipIf(!hasVector)("embedMissingNotes", () => {
  const vectors = (_url: string, { input }: { input: string[] }) =>
    input.some((text) => text.includes("Unreadable"))
      ? new Response("", { status: 400 })
      : Response.json({
          data: input.map((_, index) => ({ index, embedding: Array(768).fill(1) })),
        });

  it("skips a note that fails and still embeds the others", async () => {
    const good = [await newNote(priya, pid, "One."), await newNote(priya, pid, "Two.")];
    await newNote(priya, pid, "Unreadable.");
    service = vectors;
    expect(await embedMissingNotes()).toBeGreaterThanOrEqual(2);
    const saved = await pool.query(
      "SELECT observation_id FROM note_embeddings WHERE patient_id = $1",
      [pid]
    );
    expect(saved.rows.map((r) => r.observation_id).sort()).toEqual(good.sort());
  });

  it("throws when the AI service is down", async () => {
    await newNote(priya, pid, "One.");
    await newNote(priya, pid, "Two.");
    await expect(embedMissingNotes()).rejects.toThrow(/could not be embedded/);
  });
});

describe("callModel", () => {
  it("returns the reply, and leaves patient text out of errors", async () => {
    await expect(callModel("a", "b")).rejects.toThrow("The AI service replied with status 503");
    service = () => Response.json({ choices: [{ message: { content: "hello" } }] });
    expect(await callModel("a", "b")).toBe("hello");
    service = () =>
      Response.json({ choices: [{ finish_reason: "length", message: { content: "{}" } }] });
    await expect(callModel("a", "b")).rejects.toThrow(/cut off/);
  });
});

describe("generateHandover", () => {
  /** Replies to each note with whatever `reply` gives for its text. */
  const ai = (reply: (note: string) => unknown) => async (_rules: string, user: string) =>
    JSON.stringify(reply(JSON.parse(user).note));
  const echo = ai((text) => ({ text, urgent: false }));

  /** Keeps the real facts but replaces the notes, for sizes that are slow to create. */
  const withNotes = (texts: string[]): PatientScope => {
    const notes = texts.map((current_text) => ({
      id: randomUUID(),
      current_text,
      observed_at: new Date(),
      created_at: new Date(),
    }));
    return {
      ...scope,
      listNotes: async ({ limit, offset }) => notes.slice(offset, offset + limit) as never,
    };
  };

  it("returns null without calling the AI when nothing was recorded", async () => {
    const unused = vi.fn();
    expect(await generateHandover(scope, shift, unused)).toBeNull();
    expect(unused).not.toHaveBeenCalled();
  });

  it("throws when the AI gives nothing usable", async () => {
    await newNote(priya, pid, "Slept.");
    await expect(generateHandover(scope, shift)).rejects.toThrow(/could not write/);
    for (const reply of ["", "He is fine.", '{"text":""}']) {
      await expect(generateHandover(scope, shift, says(reply))).rejects.toThrow(/could not write/);
    }
  });

  it("labels notes, puts urgent ones first and can be saved as a draft", async () => {
    const add = async (raw_transcript: string, observed_at: string) =>
      (
        await priya.post(`/patients/${pid}/observations`, {
          capture_type: "text",
          raw_transcript,
          observed_at,
        })
      ).body.observation.id as string;
    const slept = await add("Slept.", at(-1));
    const fell = await add("Fell.", at(-20));
    const old = await add("Likes tea.", at(-48));
    const tablet = await add("Took 5 mg.", at(-2));
    await pool.query("UPDATE observations SET created_at = observed_at WHERE id = $1", [old]);
    await correct(old, "Likes milk.");
    for (const note of [slept, fell]) await addFact(note, "confirmed", "x");
    await addFact(tablet, "rejected", "x");

    const draft = (await generateHandover(
      scope,
      shift,
      // The wrong dose makes that note fall back to its own words.
      ai((text) => ({ text: text.replace("5", "50"), urgent: text === "Fell." }))
    ))!;
    const byNote = Object.fromEntries(
      draft.items.map((i) => [i.source_observation_ids[0], i.text])
    );
    expect(byNote).toEqual({
      [slept]: "Slept.",
      [fell]: "Late entry: Fell.",
      [old]: "Unconfirmed: Corrected older note: Likes milk.",
      [tablet]: "Unconfirmed: A nurse rejected part of this note: Took 5 mg.",
    });
    expect(draft.items.slice(0, 2).flatMap((i) => i.source_observation_ids).sort()).toEqual(
      [fell, tablet].sort()
    );
    expect(draft.summary).toBe(draft.items.map((i) => `- ${i.text}`).join("\n"));

    const saved = await saveGeneratedHandover({
      ...draft,
      ...shift,
      generation_id: randomUUID(),
      patient_id: pid,
      outgoing_nurse_id: NURSE.priya,
    });
    expect(saved).toMatchObject({ status: "draft", summary: draft.summary });
  });

  it("uses the note's own words when a number is added, dropped or changed", async () => {
    const rewrites: Record<string, string> = {
      "Gave insulin 10 units.": "Gave insulin.",
      "5 mg at 8:00 and 5 mg at 20:00.": "5 mg at 8:00 and 20:00.",
      "इंसुलिन १० यूनिट दी।": "Gave insulin.",
      "Ate well.": "Ate 2 meals.",
      "ఇన్సులిన్ ౧౦ యూనిట్లు.": "Insulin 10 units.",
    };
    const notes = Object.keys(rewrites);
    const draft = await generateHandover(
      withNotes(notes),
      shift,
      ai((text) => ({ text: rewrites[text], urgent: true }))
    );
    expect(draft!.items.map((i) => i.text.replace("Unconfirmed: ", ""))).toEqual([
      ...notes.slice(0, 4),
      "Insulin 10 units.",
    ]);
  });

  it("stops at the time limit and keeps a slow note in its own words", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const slow = vi.fn(() => new Promise<string>(() => {}));
    const draft = generateHandover(withNotes(["Slept.", "Slow."]), shift, (rules, user) =>
      user.includes("Slow") ? slow() : echo(rules, user)
    );
    await vi.waitFor(() => expect(slow).toHaveBeenCalled());
    vi.advanceTimersByTime(28_000);
    expect((await draft)!.items.map((i) => i.text)).toEqual([
      "Unconfirmed: Slow.",
      "Unconfirmed: Slept.",
    ]);
  });

  it("refuses more than 100 notes, and keeps the summary within its limit", async () => {
    const long = "x".repeat(10_000);
    await expect(
      generateHandover(withNotes(Array(101).fill("Slept.")), shift, echo)
    ).rejects.toMatchObject({ code: "TOO_MANY_NOTES" });
    // A rewrite this long is refused, so the note itself is used.
    const draft = (await generateHandover(
      withNotes(["Slept.", ...Array(99).fill(long)]),
      shift,
      echo
    ))!;
    expect(draft.summary.length).toBeLessThanOrEqual(20_000);
    expect(draft.summary.match(/^- Unconfirmed: /gm)).toHaveLength(100);
    expect(draft.summary.match(/cut short/g)).toHaveLength(99);
    expect(draft.items[0].text).toBe(`Unconfirmed: ${long}`);
  });
});
