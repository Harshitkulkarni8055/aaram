import { z } from "zod";
import { pool } from "../db/pool.js";
import { HttpError } from "../errors.js";
import * as embeddings from "../repositories/embedding.repository.js";
import { id, parse, text, type Page } from "../validation.js";

const model = text(100);

const embedding = z
  .array(z.number().min(-1e6).max(1e6))
  .length(768)
  // A zero vector has no direction, so it cannot be compared.
  .refine((values) => values.some((value) => Math.abs(value) > 1e-6));

const saveSchema = z.strictObject({
  observation_id: id,
  revision_id: id.nullable(),
  model,
  embedding,
});

export type NoteEmbedding = z.input<typeof saveSchema>;

/**
 * Trusted worker code only: these cover every patient.
 * Returns false if the version already had a vector from this model.
 */
export async function saveNoteEmbedding(input: NoteEmbedding): Promise<boolean> {
  const row = parse(saveSchema, input);
  const patientId = await embeddings.findVersionPatient(pool, row);
  if (!patientId) throw new HttpError(404, "Note version not found");
  return embeddings.insertEmbedding(pool, patientId, row);
}

/** Current note versions without a vector from this model, newest first. */
export const listNotesToEmbed = async (modelName: string, limit = 20) =>
  embeddings.listMissing(
    pool,
    parse(model, modelName),
    parse(z.int().min(1).max(100), limit)
  );

export const searchByEmbedding = async (
  patientId: string,
  modelName: string,
  vector: number[],
  page: Page
) =>
  embeddings.searchSimilar(
    pool,
    patientId,
    parse(model, modelName),
    parse(embedding, vector),
    page
  );
