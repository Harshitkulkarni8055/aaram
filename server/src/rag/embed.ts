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

/** Embeds every current note version that has no vector yet, for all patients. */
export async function embedMissingNotes(): Promise<number> {
  let done = 0;
  for (;;) {
    const notes = await listNotesToEmbed(EMBED_MODEL, 50);
    if (notes.length === 0) return done;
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
    done += notes.length;
  }
}
