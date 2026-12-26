import { listNotesToEmbed, saveNoteEmbedding } from "../services/embedding.service.js";
import { post } from "./provider.js";

export const EMBED_MODEL = "embeddinggemma-2";

async function embed(input: string[], timeoutMs: number): Promise<number[][]> {
  const { data } = await post<{ data: { index: number; embedding: number[] }[] }>(
    "/embeddings",
    () => ({ model: EMBED_MODEL, input }),
    timeoutMs
  );
  if (data.length !== input.length) {
    throw new Error("The AI service returned the wrong number of embeddings");
  }
  return data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
}

// The model expects these prefixes, and Sarvam does not add them.
export const embedQuestion = async (question: string) =>
  (await embed([`task: search result | query: ${question}`], 5_000))[0];

type Note = Awaited<ReturnType<typeof listNotesToEmbed>>[number];

async function embedAndSave(notes: Note[]): Promise<void> {
  const vectors = await embed(
    notes.map((n) => `title: none | text: ${n.text}`),
    10_000
  );
  for (const [i, { observation_id, revision_id }] of notes.entries()) {
    await saveNoteEmbedding({
      observation_id,
      revision_id,
      model: EMBED_MODEL,
      embedding: vectors[i],
    });
  }
}

/**
 * Embeds every current note version that has no vector yet, for all patients.
 * A note that fails is skipped until the next call. Throws if a whole batch fails, or if
 * notes failed and none were embedded, so the caller waits before trying again.
 */
export async function embedMissingNotes(): Promise<number> {
  const failed = new Set<string>();
  let done = 0;
  for (;;) {
    // shortcut: 100 failing notes would hide older ones; then listNotesToEmbed needs an offset.
    const waiting = await listNotesToEmbed(EMBED_MODEL, 100);
    const notes = waiting.filter((n) => !failed.has(n.observation_id)).slice(0, 20);
    if (notes.length === 0) {
      if (failed.size > 0 && done === 0) throw new Error("Notes could not be embedded");
      return done;
    }
    try {
      await embedAndSave(notes);
      done += notes.length;
    } catch {
      // Try each alone, so one bad note does not hold back the rest.
      const results = await Promise.allSettled(notes.map((n) => embedAndSave([n])));
      const bad = notes.filter((_, i) => results[i].status === "rejected");
      if (bad.length === notes.length && bad.length > 1) {
        throw new Error("Notes could not be embedded");
      }
      if (bad.length) console.error(`${bad.length} notes could not be embedded`);
      bad.forEach((n) => failed.add(n.observation_id));
      done += notes.length - bad.length;
    }
  }
}
