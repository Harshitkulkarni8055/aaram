import { pool } from "../db/pool.js";
import { HttpError } from "../errors.js";
import { answerQuestion } from "../rag/answer.js";
import { generateHandover, TooManyNotesError } from "../rag/handover.js";
import { transcribe } from "../rag/transcribe.js";
import { findByGenerationId } from "../repositories/handover.repository.js";
import type { AuthUser } from "../types/auth.js";
import type { Period } from "../validation.js";
import { storeGeneratedHandover } from "./automation.service.js";
import { requireIncomingNurse } from "./handover.service.js";
import { openPatientScope } from "./patient-scope.service.js";

/** A failure must never look like "not enough information" or a quiet shift. */
function unavailable(error: unknown): HttpError {
  if (error instanceof HttpError) return error;
  if (error instanceof TooManyNotesError) {
    return new HttpError(400, "Too many notes; choose a shorter period");
  }
  console.error(
    "Assistant failed:",
    error instanceof Error ? error.stack : "non-Error value thrown"
  );
  return new HttpError(503, "The assistant is unavailable. Please try again");
}

/** Returns text for the nurse to check. Nothing is saved. */
export const transcribeNote = (...recording: Parameters<typeof transcribe>) =>
  transcribe(...recording).catch((error) => {
    throw unavailable(error);
  });

export async function ask(user: AuthUser, patientId: string, question: string) {
  const scope = await openPatientScope(user, patientId);
  const answer = await answerQuestion(scope, question).catch((error) => {
    throw unavailable(error);
  });

  return {
    text: answer.answer,
    enough_information: answer.enoughInformation,
    uses_unconfirmed: answer.usesUnconfirmed,
    citations: answer.citations.map((source) => ({
      observation_id: source.sourceId,
      revision_id: source.revisionId,
      card_field_id: source.factId,
      category: source.category,
      text: source.text,
      rejected: source.rejected,
      observed_at: source.recordedAt,
      author_name: source.authorName,
      status: source.status,
    })),
    conflicts: answer.conflicts.map((conflict) => ({
      card_field_ids: conflict.factIds,
      observation_ids: conflict.sourceIds,
      texts: conflict.texts,
    })),
  };
}

/** Returns a null handover when nothing was recorded in the period. */
export async function draftHandover(
  user: AuthUser,
  patientId: string,
  input: Period & {
    generation_id: string;
    incoming_nurse_id?: string | undefined;
  }
) {
  if (user.role !== "nurse") {
    throw new HttpError(403, "Only nurses can hand over a shift");
  }

  const findSaved = async () => {
    const saved = await findByGenerationId(pool, input.generation_id);
    if (
      saved &&
      (saved.patient_id !== patientId || saved.outgoing_nurse_id !== user.id)
    ) {
      throw new HttpError(409, "Generation ID already used");
    }
    return saved;
  };

  const earlier = await findSaved();
  if (earlier) return { created: false, handover: earlier };

  // Checked again on saving, but the nurse should not wait for the AI first.
  await requireIncomingNurse(pool, patientId, user.id, input.incoming_nurse_id);

  const scope = await openPatientScope(user, patientId);
  const { period_start, period_end } = input;
  const draft = await generateHandover(scope, { period_start, period_end }).catch(
    (error) => {
      throw unavailable(error);
    }
  );
  if (!draft) return { created: false, handover: null };

  try {
    return await storeGeneratedHandover({
      ...draft,
      ...input,
      patient_id: patientId,
      outgoing_nurse_id: user.id,
    });
  } catch (error) {
    // The same request, sent twice at once, saved its own wording first.
    if (error instanceof HttpError && error.status === 409) {
      const twin = await findSaved();
      if (twin) return { created: false, handover: twin };
    }
    throw error;
  }
}
