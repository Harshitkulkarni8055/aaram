import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { app } from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { NURSE, api, newPatient, tokenFor } from "./helpers.js";

let priya: string;
let rahul: string;
let pid: string;
/** What the fake speech service does. */
let service: (url: string, init: RequestInit) => Response | Promise<Response>;
let calls: number;
let logged: ReturnType<typeof vi.spyOn>;

const RECORDING = Buffer.from("sound of a voice");
const says = (transcript: unknown, language_code: string | null = "te-IN") => () =>
  Response.json({ transcript, language_code });
const refuses = (message: string) => () =>
  Response.json({ error: { code: "invalid_request_error", message } }, { status: 400 });

const send = (
  { token = priya, type = "audio/mp4", query = "", body = RECORDING as Buffer | null } = {}
) => {
  const req = request(app).post(`/api/v1/patients/${pid}/transcriptions${query}`);
  if (token) req.set("Authorization", `Bearer ${token}`);
  if (type) req.set("Content-Type", type);
  return body ? req.send(body) : req;
};

beforeAll(async () => {
  priya = await tokenFor("priya");
  rahul = await tokenFor("rahul");
  pid = await newPatient(api(await tokenFor("admin")), NURSE.priya);
});
beforeEach(() => {
  calls = 0;
  service = says("ఇన్సులిన్ 10 యూనిట్లు.");
  vi.stubEnv("AI_URL", "http://ai.test/v2");
  vi.stubEnv("AI_KEY", "test-key");
  vi.stubGlobal("fetch", async (url: URL, init: RequestInit) => {
    calls += 1;
    return service(String(url), init);
  });
  logged = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
afterAll(async () => {
  await pool.end();
});

it("returns the words in the language spoken, and saves nothing", async () => {
  let sent: FormData | undefined;
  service = (url, init) => {
    expect(url).toBe("http://ai.test/speech-to-text");
    expect(init.headers).toEqual({ "api-subscription-key": "test-key" });
    sent = init.body as FormData;
    return says("  ఇన్సులిన్ 10 యూనిట్లు. ")();
  };
  const res = await send({ query: "?language=te", type: "audio/mp4; codecs=aac" });
  expect(res.status).toBe(200);
  expect(res.body).toEqual({
    transcription: { text: "ఇన్సులిన్ 10 యూనిట్లు.", language: "te" },
  });
  expect(sent!.get("mode")).toBe("transcribe");
  expect(sent!.get("language_code")).toBe("te-IN");
  const file = sent!.get("file") as File;
  expect(file.type).toBe("");
  expect(Buffer.from(await file.arrayBuffer())).toEqual(RECORDING);
  const { rowCount } = await pool.query("SELECT 1 FROM observations WHERE patient_id = $1", [pid]);
  expect(rowCount).toBe(0);
});

it("detects the language when none is given, and refuses one it does not offer", async () => {
  service = (_url, init) => {
    expect((init.body as FormData).get("language_code")).toBe("unknown");
    return says("दूध", "hi-IN")();
  };
  expect((await send()).body.transcription.language).toBe("hi");
  calls = 0;
  for (const query of ["?language=fr", "?language=telugu!", "?language=te&language=hi"]) {
    expect((await send({ query })).status, query).toBe(400);
  }
  expect(calls).toBe(0);
});

it("needs a signed-in nurse with access to the patient", async () => {
  expect((await send({ token: "" })).status).toBe(401);
  expect((await send({ token: rahul })).status).toBe(404);
  expect(calls).toBe(0);
});

it("refuses a recording that is empty, too big or not audio", async () => {
  expect((await send({ body: Buffer.alloc(0) })).status).toBe(400);
  expect((await send({ body: null })).status).toBe(400);
  expect((await send({ body: Buffer.alloc(2 * 1024 * 1024 + 1) })).status).toBe(413);
  expect((await send({ body: Buffer.alloc(2 * 1024 * 1024) })).status).toBe(200);
  for (const type of ["", "text/plain", "video/mp4", "application/json", "audio/"]) {
    const body = type === "application/json" ? Buffer.from("{}") : RECORDING;
    expect((await send({ type, body })).status, type).toBe(415);
  }
  expect(calls).toBe(1);
});

it("says when a recording is too long, unreadable or has no speech", async () => {
  service = refuses("Audio duration exceeds the maximum limit of 30 seconds.");
  expect(await send()).toMatchObject({ status: 400, body: { error: expect.stringMatching(/too long/) } });
  service = refuses("Failed to read the file, please check the audio format.");
  expect((await send()).status).toBe(415);
  // The last ones are what the real service wrote for silence.
  for (const [blank, language] of [["", null], ["  \n", null], ["...", "en-IN"], ["हाँ।", "hi-IN"], ["ఆ", "te-IN"], ["ஆமாம்.", "ta-IN"]] as const) {
    service = says(blank, language);
    expect(await send(), blank).toMatchObject({
      status: 400,
      body: { error: expect.stringMatching(/^No speech was heard/) },
    });
  }
  service = says("Yes, she fell.", "en-IN");
  expect((await send()).status).toBe(200);
});

it("reports any other failure as 503, without what was said", async () => {
  const failures: (typeof service)[] = [
    () => { throw new Error("secret words"); },
    () => { throw new DOMException("secret words", "TimeoutError"); },
    () => new Response("secret words", { status: 200 }),
    () => Response.json({ error: { message: "secret words" } }, { status: 500 }),
    () => Response.json({ error: { message: "secret words" } }, { status: 403 }),
    refuses("secret words: unknown model"),
    says(null),
  ];
  for (const failure of failures) {
    service = failure;
    const res = await send();
    expect(res.status).toBe(503);
    expect(JSON.stringify(res.body)).not.toContain("secret");
  }
  vi.stubEnv("AI_KEY", "");
  expect((await send()).status).toBe(503);
  expect(logged).toHaveBeenCalled();
  expect(JSON.stringify(logged.mock.calls)).not.toContain("secret");
});
