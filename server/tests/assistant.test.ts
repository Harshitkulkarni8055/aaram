import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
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
/** The fake AI's reply to a chat request; it has no embeddings. */
let reply: (user: string) => unknown;
let chats: number;

const hour = 60 * 60 * 1000;
const at = (hours: number) => new Date(Date.now() + hours * hour).toISOString();
const shift = () => ({
  generation_id: randomUUID(),
  period_start: at(-8),
  period_end: at(1),
});

beforeAll(async () => {
  admin = api(await tokenFor("admin"));
  priya = api(await tokenFor("priya"));
});

beforeEach(async () => {
  pid = await newPatient(admin, NURSE.priya, NURSE.rahul);
  chats = 0;
  reply = () => ({ text: "Slept well.", urgent: false });
  vi.stubEnv("AI_URL", "http://ai.test");
  vi.stubEnv("AI_MODEL", "fake");
  vi.stubEnv("AI_KEY", "test-key");
  vi.stubGlobal("fetch", async (url: string, init: { body: string }) => {
    if (!url.endsWith("/chat/completions")) {
      return new Response("", { status: 503 });
    }
    chats += 1;
    const content = JSON.stringify(
      await reply(JSON.parse(init.body).messages[1].content)
    );
    return Response.json({ choices: [{ message: { content } }] });
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

afterAll(async () => {
  await pool.end();
});

const aiFails = () => {
  reply = () => {
    throw new Error("secret detail");
  };
};

describe("questions", () => {
  const ask = (question: unknown, who = priya) =>
    who.post(`/patients/${pid}/questions`, { question });

  it("answers with its sources, in the API's own field names", async () => {
    const note = await newNote(priya, pid, "Likes ginger tea.");
    reply = () => ({ answer: "Yes.", sourceIds: ["n1"], enoughInformation: true });
    const res = await ask("Does she like tea?");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      answer: {
        text: "Yes.",
        enough_information: true,
        uses_unconfirmed: true,
        citations: [
          {
            observation_id: note,
            revision_id: null,
            card_field_id: null,
            category: null,
            text: "Likes ginger tea.",
            rejected: [],
            observed_at: expect.any(String),
            author_name: "Priya Reddy",
            status: "unconfirmed",
          },
        ],
        conflicts: [],
      },
    });
    expect((await ask("Does she like tea?", admin)).status).toBe(200);
  });

  it("says so when the notes hold nothing relevant", async () => {
    const res = await ask("Does she like tea?");
    expect(res.status).toBe(200);
    expect(res.body.answer.enough_information).toBe(false);
    expect(chats).toBe(0);
  });

  it("reports an AI failure as a failure, without its details", async () => {
    await newNote(priya, pid, "Likes tea.");
    aiFails();
    const res = await ask("tea?");
    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      error: "The assistant is unavailable. Please try again",
    });
  });

  it("rejects missing, blank and very long questions", async () => {
    for (const question of [undefined, " ", 5, "x".repeat(501)]) {
      const res = await ask(question);
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: "Invalid question" });
    }
  });
});

describe("generated handovers", () => {
  const generate = (body: object, who = priya) =>
    who.post(`/patients/${pid}/handovers/generate`, body);

  it("saves a draft for the nurse to confirm, once per generation", async () => {
    const note = await newNote(priya, pid, "Slept all night.");
    const input = { ...shift(), incoming_nurse_id: NURSE.rahul };
    const first = await generate(input);
    expect(first.status).toBe(201);
    expect(first.body.handover).toMatchObject({
      status: "draft",
      is_generated: true,
      outgoing_nurse_id: NURSE.priya,
      incoming_nurse_id: NURSE.rahul,
      items: [
        { text: "Unconfirmed: Slept well.", source_observation_ids: [note] },
      ],
    });
    const { id } = first.body.handover;
    expect(await auditActions(id)).toEqual(["handover.created"]);

    // A retry returns the saved draft, even if the AI would now differ.
    reply = () => ({ text: "Different.", urgent: false });
    const again = await generate(input);
    expect(again.status).toBe(200);
    expect(again.body).toEqual(first.body);
    expect(chats).toBe(1);
    const confirmed = await priya.post(`/patients/${pid}/handovers/${id}/confirm`);
    expect(confirmed.status).toBe(200);
  });

  it.each([
    ["different", "ab"],
    ["the same", "aa"],
  ])("saves one of two requests sent at once when the AI words them %s", async (_name, versions) => {
    await newNote(priya, pid, "Slept.");
    let count = 0;
    let bothAsked = () => {};
    const together = new Promise<void>((resolve) => (bothAsked = resolve));
    reply = async () => {
      const version = versions[count++];
      if (count === 2) bothAsked();
      await together;
      return { text: `Version ${version}.`, urgent: false };
    };
    const input = shift();
    const both = await Promise.all([generate(input), generate(input)]);
    expect(both.map((res) => res.status).sort()).toEqual([200, 201]);
    expect(both[0]!.body).toEqual(both[1]!.body);
  });

  it("returns null when nothing was recorded, and saves nothing", async () => {
    const res = await generate(shift());
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ handover: null });
    expect((await priya.get(`/patients/${pid}/handovers`)).body.handovers).toEqual([]);
  });

  it("reports an AI failure as a failure, and saves nothing", async () => {
    await newNote(priya, pid, "Slept.");
    aiFails();
    const res = await generate(shift());
    expect(res.status).toBe(503);
    expect(JSON.stringify(res.body)).not.toContain("secret");
    expect((await priya.get(`/patients/${pid}/handovers`)).body.handovers).toEqual([]);
  });

  it("asks for a shorter period when there are over 100 notes", async () => {
    await pool.query(
      `INSERT INTO observations (patient_id, author_id, capture_type, raw_transcript)
       SELECT $1, $2, 'text', 'Note ' || n FROM generate_series(1, 101) n`,
      [pid, NURSE.priya]
    );
    const res = await generate(shift());
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/shorter period/);
    expect(chats).toBe(0);
  });

  it("checks everything it can before calling the AI", async () => {
    await newNote(priya, pid, "Slept.");
    const cases: [object, number][] = [
      [{ ...shift(), generation_id: undefined }, 400],
      [{ ...shift(), period_end: at(-9) }, 400],
      [{ ...shift(), incoming_nurse_id: NURSE.priya }, 400],
      [{ ...shift(), incoming_nurse_id: NURSE.anjali }, 400],
    ];
    for (const [body, status] of cases) {
      expect((await generate(body)).status).toBe(status);
    }
    expect((await generate(shift(), admin)).status).toBe(403);
    expect(chats).toBe(0);
  });

  it("does not reveal another patient's draft through its generation ID", async () => {
    await newNote(priya, pid, "Slept.");
    const input = shift();
    await generate(input);
    const other = await newPatient(admin, NURSE.priya);
    const res = await priya.post(`/patients/${other}/handovers/generate`, input);
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: "Generation ID already used" });
  });
});
