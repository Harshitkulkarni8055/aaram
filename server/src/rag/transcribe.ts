import { HttpError } from "../errors.js";

const MODEL = "saaras:v4";
/** The languages the app offers, in the form the speech service wants. */
const LANGUAGES = new Map([
  ["en", "en-IN"],
  ["hi", "hi-IN"],
  ["te", "te-IN"],
]);

/** What the service writes for silence. A note of only these says nothing anyway. */
const FILLERS = new Set(
  "yes yeah ok okay hmm hm um uh ah हाँ हां जी अ आ हम्म ఆ అ అవును హా ఊ హ్మ్".split(" ")
);

const NO_SPEECH = "No speech was heard in English, Hindi or Telugu";

const baseOf = (code: string) => code.split("-")[0]!;

/**
 * Turns up to 30 seconds of speech into text in the language spoken, with spoken
 * numbers as digits. Never logs or keeps the recording, the text or the reply.
 */
export async function transcribe(audio: Buffer, language?: string) {
  const spoken = language && LANGUAGES.get(baseOf(language));
  if (language && !spoken) throw new HttpError(400, "Invalid language");
  const { AI_URL, AI_KEY } = process.env;
  if (!AI_URL || !AI_KEY) throw new Error("The AI is not set up: AI_URL or AI_KEY is missing");

  const form = new FormData();
  // Without a type, the service finds the format itself. With one, it refuses some phones' names for it.
  form.append("file", new Blob([new Uint8Array(audio)]), "recording");
  form.append("model", MODEL);
  // Not "verbatim": this mode writes "ten units" as "10 units", which dose checks need.
  form.append("mode", "transcribe");
  form.append("language_code", spoken ?? "unknown");

  let res: Response;
  let reply: {
    transcript?: unknown;
    language_code?: string | null;
    error?: { message?: string };
  };
  try {
    res = await fetch(new URL("/speech-to-text", AI_URL), {
      method: "POST",
      headers: { "api-subscription-key": AI_KEY },
      body: form,
      signal: AbortSignal.timeout(25_000),
    });
    reply = await res.json();
  } catch (error) {
    // The original error could quote the reply.
    const late = (error as Error).name === "TimeoutError";
    throw new Error(late ? "The speech service took too long" : "The speech service failed");
  }

  if (res.status === 400) {
    // The service has one code for every bad recording, so its message must be read.
    const reason = reply.error?.message ?? "";
    if (/duration/i.test(reason)) {
      throw new HttpError(400, "The recording is too long; use 30 seconds or less");
    }
    if (/read the file|audio format/i.test(reason)) {
      throw new HttpError(415, "The recording could not be read as audio");
    }
  }
  if (!res.ok || typeof reply.transcript !== "string") {
    throw new Error(`The speech service gave no usable reply (status ${res.status})`);
  }

  const text = reply.transcript.trim();
  const words = text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const heard = baseOf(reply.language_code ?? spoken ?? "en");
  if (words.every((word) => FILLERS.has(word)) || !LANGUAGES.has(heard)) {
    throw new HttpError(400, NO_SPEECH);
  }
  return { text, language: heard };
}
