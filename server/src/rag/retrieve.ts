import type { PatientScope } from "../services/patient-scope.service.js";
import { EMBED_MODEL, embedQuestion } from "./embed.js";
import { readFacts } from "./facts.js";

export interface Evidence {
  sourceId: string; // the note's ID
  revisionId: string | null; // the version quoted; null for the original
  factId: string | null; // null when this is the whole note
  category: string | null;
  text: string;
  rejected: string[]; // values from this note that a nurse judged wrong
  recordedAt: Date;
  authorName: string;
  status: "confirmed" | "unconfirmed";
}

/** A confirmed fact and a pending one about the same topic, with different values. */
export interface Conflict {
  factIds: [string, string];
  sourceIds: [string, string];
  texts: [string, string];
}

const MAX_NOTES = 5;

// Too common to say what a question is about. Also the search operator "or".
const COMMON = new Set(
  "a an and any are at be can did do does for from has have he her him his how i in is it me my of on or our she should tell that the their them there they this to was what when where which who why will with".split(" ")
);

const wordsIn = (question: string) =>
  [...new Set(question.slice(0, 300).toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])]
    .filter((word) => !COMMON.has(word))
    .slice(0, 40); // keeps the query under the 500 characters searchNotes allows

export async function retrievePatientMemory(scope: PatientScope, question: string) {
  const words = wordsIn(question);
  const byMeaning = async () => {
    if (!question.trim()) return [];
    try {
      const vector = await embedQuestion(question);
      return await scope.searchSimilarNotes(EMBED_MODEL, vector, { limit: 20, offset: 0 });
    } catch (error) {
      console.error("Searching by words only:", (error as Error).message);
      return [];
    }
  };
  const [similar, worded, facts] = await Promise.all([
    byMeaning(),
    words.length ? scope.searchNotes(words.join(" or "), { limit: 100, offset: 0 }) : [],
    readFacts(scope),
  ]);

  const matches = (text: string) => words.filter((w) => text.toLowerCase().includes(w)).length;
  const ranked = worded
    .map((note) => ({ note, count: matches(note.current_text) }))
    .sort((a, b) => b.count - a.count)
    .map(({ note }) => note);

  // Merge by position (reciprocal rank fusion), because the scores are not comparable.
  const merged = new Map<string, { note: (typeof worded)[number]; score: number }>();
  for (const list of [similar, ranked]) {
    list.forEach((note, i) => {
      const score = (merged.get(note.id)?.score ?? 0) + 1 / (61 + i);
      merged.set(note.id, { note, score });
    });
  }
  const notes = [...merged.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_NOTES)
    .map(({ note }) => note);

  const describe = (f: { field_key: string; field_value: string }) =>
    `${f.field_key.replaceAll("_", " ")}: ${f.field_value}`;

  // A fact is shown with its note's time and author.
  const sources = new Map(notes.map((note) => [note.id, note]));
  const missing = new Set(
    facts.confirmed.map((f) => f.source_observation_id).filter((id) => !sources.has(id))
  );
  for (const note of await Promise.all([...missing].map((id) => scope.getNote(id)))) {
    sources.set(note.id, note);
  }

  const evidence: Evidence[] = [
    ...facts.confirmed.map((f): Evidence => {
      const note = sources.get(f.source_observation_id)!;
      return {
        sourceId: note.id,
        revisionId: f.source_revision_id,
        factId: f.id,
        category: f.field_type,
        text: describe(f),
        rejected: [],
        recordedAt: note.observed_at,
        authorName: note.author_name,
        // The note was corrected after a nurse confirmed this.
        status: f.source_is_current ? "confirmed" : "unconfirmed",
      };
    }),
    ...notes.map((note): Evidence => ({
      sourceId: note.id,
      revisionId: note.revision_id,
      factId: null,
      category: null,
      text: note.current_text,
      rejected: facts.rejected
        .filter((f) => f.source_observation_id === note.id && f.source_is_current)
        .map(describe),
      recordedAt: note.observed_at,
      authorName: note.author_name,
      status: facts.isConfirmed(note.id) ? "confirmed" : "unconfirmed",
    })),
  ];

  // The type matters: "drink milk" can be liked or avoided.
  const side = (f: { field_type: string; field_key: string; field_value: string }) =>
    `${f.field_key.replaceAll("_", " ")} (${f.field_type}): ${f.field_value}`;
  const conflicts = facts.pending.flatMap((f): Conflict[] => {
    const other = facts.confirmed.find((c) => c.id === f.conflicting_field?.id);
    if (!other || !f.source_is_current) return [];
    return [
      {
        factIds: [other.id, f.id],
        sourceIds: [other.source_observation_id, f.source_observation_id],
        texts: [side(other), side(f)],
      },
    ];
  });
  return { evidence, conflicts };
}
