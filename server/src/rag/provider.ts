import "dotenv/config";

/** Sends rules and data to the AI and returns its reply. Tests pass a fake. */
export type Generate = (system: string, user: string) => Promise<string>;

export class CutOffError extends Error {
  constructor() {
    super("The AI's reply was cut off");
  }
}

export const isAiSetUp = () =>
  Boolean(process.env.AI_URL && process.env.AI_MODEL && process.env.AI_KEY);

/** Calls Sarvam AI's OpenAI-style API. Set AI_URL, AI_MODEL and AI_KEY in .env. */
export async function post<T>(
  path: string,
  body: (model: string) => object,
  timeoutMs: number
): Promise<T> {
  const { AI_URL, AI_MODEL, AI_KEY } = process.env;
  if (!AI_URL || !AI_MODEL || !AI_KEY) {
    throw new Error("The AI is not set up: AI_URL, AI_MODEL or AI_KEY is missing");
  }
  try {
    const res = await fetch(`${AI_URL}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${AI_KEY}`,
      },
      body: JSON.stringify(body(AI_MODEL)),
      signal: AbortSignal.timeout(timeoutMs),
    });
    // Status only: the body can repeat patient text.
    if (!res.ok) throw new Error(`The AI service replied with status ${res.status}`);
    return (await res.json()) as T;
  } catch (error) {
    if ((error as Error).name !== "TimeoutError") throw error;
    throw new Error("The AI service took too long to reply");
  }
}

interface ChatReply {
  choices?: { finish_reason?: string; message?: { content?: string | null } }[];
}

export const callModel: Generate = async (system, user) => {
  const reply = await post<ChatReply>(
    "/chat/completions",
    (model) => ({
      model,
      max_tokens: 4096, // includes thinking; the most Sarvam's starter plan allows
      temperature: 0.2,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      // No response_format: it makes sarvam-105b skip thinking and return blanks.
    }),
    25_000 // plus 5 s to embed a question: 30 s in all
  );
  const choice = reply.choices?.[0];
  if (choice?.finish_reason === "length") throw new CutOffError();
  return choice?.message?.content ?? "";
};

/** Reads the JSON in a reply that may have text around it. */
export function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
  } catch {
    return undefined;
  }
}
