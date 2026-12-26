# Automation and RAG integration

**Status: provisional.** The RAG developer has agreed to the tables, UUIDs, ES modules and job queue. The database rules in section 2 are live (migrations 001–007; 007 needs pgvector). The question and handover routes call the code in `src/rag/`; see [Open decisions](#11-open-decisions).

## 1. Overview

```
nurse saves or corrects a note
  -> observation/revision + processing_job (one transaction)
  -> worker: claimJobs()  -> LLM extraction (yours)  -> completeJob()
  -> card_fields, status 'pending'
  -> nurse confirms or rejects
```

Rules that always hold:

1. Generated facts are stored as `pending`. Only a nurse or administrator can confirm them, through the API.
2. Original notes and revisions can never be changed or deleted.
3. Every fact and handover source belongs to the same patient as the note it cites.
4. A generated fact never replaces a confirmed one. A nurse has to name the fact being replaced.

### Responsibilities

| Backend | Automation / RAG |
|---|---|
| Creating jobs, claiming, leases, retries | Running the worker loop |
| Validating and storing output | Prompts, extraction, embeddings |
| Access control and patient scoping | Using only the scoped interfaces |
| Full-text matching | Ranking and answer generation |
| Confirmation, conflicts, audit log | Citing sources in every answer |
| Schema and migrations | Requesting schema changes, not making them |

## 2. Table schemas

These show the final state after all migrations. `migrations/` is authoritative. PostgreSQL 15 or later is required (`NULLS NOT DISTINCT`).

<!-- schema:start -->
```sql
CREATE TABLE observations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patients(id),
    author_id UUID NOT NULL REFERENCES users(id),
    capture_type TEXT NOT NULL CHECK (capture_type IN ('voice', 'text')),
    raw_transcript TEXT NOT NULL CHECK (length(trim(raw_transcript)) > 0),
    audio_ref TEXT,
    language TEXT NOT NULL DEFAULT 'en',
    client_note_id UUID NOT NULL DEFAULT gen_random_uuid(),
    observed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (author_id, client_note_id),
    UNIQUE (id, patient_id)
);

CREATE TABLE observation_revisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    observation_id UUID NOT NULL REFERENCES observations(id),
    edited_by UUID NOT NULL REFERENCES users(id),
    revised_text TEXT NOT NULL,
    revision_number INTEGER NOT NULL CHECK (revision_number > 0),
    edit_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (observation_id, revision_number),
    UNIQUE (id, observation_id)
);

CREATE TABLE processing_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    observation_id UUID NOT NULL REFERENCES observations(id),
    revision_id UUID, -- NULL: the original note
    job_type TEXT NOT NULL DEFAULT 'structure_note',
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 3,
    error_message TEXT,
    available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    lease_token UUID,
    lease_expires_at TIMESTAMPTZ,
    FOREIGN KEY (revision_id, observation_id)
        REFERENCES observation_revisions(id, observation_id),
    UNIQUE (id, observation_id),
    -- A lease exists exactly while the job is processing.
    CHECK (
        (status = 'processing') = (lease_token IS NOT NULL)
        AND (status = 'processing') = (lease_expires_at IS NOT NULL)
    )
);

-- One job per note version.
CREATE UNIQUE INDEX unique_job_per_note_version
ON processing_jobs(observation_id, revision_id, job_type) NULLS NOT DISTINCT;

CREATE TABLE card_fields (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patients(id),
    source_observation_id UUID NOT NULL,
    source_revision_id UUID, -- NULL: drawn from the original note
    field_type TEXT NOT NULL CHECK (field_type IN (
        'preference', 'avoid', 'care_need', 'family_contact', 'medical_flag'
    )),
    field_key TEXT NOT NULL,
    field_value TEXT NOT NULL,
    source_excerpt TEXT,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'confirmed', 'rejected', 'superseded')),
    confirmed_by UUID REFERENCES users(id),
    confirmed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processing_job_id UUID, -- set on every generated fact
    FOREIGN KEY (source_observation_id, patient_id)
        REFERENCES observations(id, patient_id),
    FOREIGN KEY (source_revision_id, source_observation_id)
        REFERENCES observation_revisions(id, observation_id),
    FOREIGN KEY (processing_job_id, source_observation_id)
        REFERENCES processing_jobs(id, observation_id),
    CHECK (status <> 'confirmed'
        OR (confirmed_by IS NOT NULL AND confirmed_at IS NOT NULL))
);

-- One confirmed fact per topic, and no identical pending facts.
CREATE UNIQUE INDEX unique_confirmed_card_field
ON card_fields(patient_id, field_type, LOWER(field_key))
WHERE status = 'confirmed';

CREATE UNIQUE INDEX unique_pending_card_field
ON card_fields(patient_id, field_type, LOWER(field_key), MD5(LOWER(field_value)))
WHERE status = 'pending';

CREATE TABLE handovers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patients(id),
    outgoing_nurse_id UUID NOT NULL REFERENCES users(id),
    incoming_nurse_id UUID REFERENCES users(id),
    period_start TIMESTAMPTZ NOT NULL,
    period_end TIMESTAMPTZ NOT NULL,
    summary TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'confirmed', 'acknowledged')),
    confirmed_at TIMESTAMPTZ,
    acknowledged_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    generation_id UUID UNIQUE, -- set only on generated drafts
    items JSONB NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(items) = 'array'),
    UNIQUE (id, patient_id),
    CHECK (period_end >= period_start),
    CHECK (incoming_nurse_id <> outgoing_nurse_id),
    CHECK (
        (status = 'draft' OR confirmed_at IS NOT NULL)
        AND (status <> 'acknowledged'
            OR (acknowledged_at IS NOT NULL AND incoming_nurse_id IS NOT NULL))
    )
);

CREATE TABLE handover_sources (
    handover_id UUID NOT NULL REFERENCES handovers(id),
    observation_id UUID NOT NULL REFERENCES observations(id),
    patient_id UUID NOT NULL,
    PRIMARY KEY (handover_id, observation_id),
    FOREIGN KEY (handover_id, patient_id) REFERENCES handovers(id, patient_id),
    FOREIGN KEY (observation_id, patient_id)
        REFERENCES observations(id, patient_id)
);

-- Only where the pgvector extension is enabled (migration 007).
CREATE TABLE note_embeddings (
    observation_id UUID NOT NULL,
    revision_id UUID, -- NULL: the original note
    patient_id UUID NOT NULL,
    model TEXT NOT NULL,
    embedding vector(768) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE NULLS NOT DISTINCT (observation_id, revision_id, model),
    FOREIGN KEY (observation_id, patient_id)
        REFERENCES observations(id, patient_id),
    FOREIGN KEY (revision_id, observation_id)
        REFERENCES observation_revisions(id, observation_id)
);

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES users(id), -- NULL: changed by automation
    patient_id UUID REFERENCES patients(id),
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID NOT NULL,
    old_values JSONB,
    new_values JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Full-text search indexes.
CREATE INDEX idx_observations_search
ON observations USING GIN (to_tsvector('simple', raw_transcript));
CREATE INDEX idx_revisions_search
ON observation_revisions USING GIN (to_tsvector('simple', revised_text));
CREATE INDEX idx_card_fields_search
ON card_fields USING GIN (to_tsvector('simple', field_key || ' ' || field_value));
```
<!-- schema:end -->

Triggers reject:

- updates to a note's `id`, `patient_id`, `author_id` or `raw_transcript`, and deletion of notes
- any update or deletion of `observation_revisions` and `audit_logs`
- inserting a `card_fields` row that has a `processing_job_id` and is not `pending`
- updates to the content or source columns of `card_fields` (status changes are allowed)

## 3. Job lifecycle

```
                 claim                 completeJob
  pending ----------------> processing -----------> completed
     ^                       |   |  ^
     |  failJob, attempts    |   |  | lease expired, attempts left:
     +------- left ----------+   |  +--- claimed again, new token
     |                           |
     |  requeueFailedJob         | failJob with no attempts left or
     +---------------- failed <--+ retryable: false, or lease expired
                                   on the last attempt
```

| Rule | Value (provisional) |
|---|---|
| Lease | 10 minutes from the claim, not renewable |
| Attempts | 3; counted when the job is claimed |
| Retry delay | 30 s, then 4 minutes; never more than 1 hour |
| Order | Oldest `available_at` first |

- **Concurrency:** claims use `FOR UPDATE SKIP LOCKED`, so any number of workers can claim at once without sharing a job.
- **Abandoned jobs:** there is no separate recovery process. Each `claimJobs` call also picks up jobs with an expired lease and fails those that have used every attempt. If no worker is running, nothing is recovered until one starts.
- **Long outages:** a job fails for good after about 5 minutes of errors. Once the AI works again, call `requeueFailedJobs()`. It also retries jobs that failed with `retryable: false`.
- **Lost leases:** each claim gets a new `lease_token`. A slow worker whose job was reclaimed gets a 409 and can store nothing.
- **Deduplication:** each version of a note has at most one job per `job_type`.
- **Claim only what you can finish** in 10 minutes; use a small `limit`.

## 4. TypeScript interfaces

Import from `src/services/automation.service.ts` and `src/services/patient-scope.service.ts`. The worker needs the same environment variables as the server.

```ts
interface JobLease {
  job_id: string;
  lease_token: string;
}

interface ClaimedJob extends JobLease {
  lease_expires_at: Date;
  attempt: number; // starts at 1
  max_attempts: number;
  patient_id: string;
  observation_id: string;
  revision_id: string | null; // null: text is the original note
  text: string; // the exact version to process
  language: string;
  observed_at: Date;
}

interface JobOutput {
  generator: string; // model and prompt version, up to 100 characters
  candidates: CandidateFact[]; // up to 50; may be empty
}

interface CandidateFact {
  field_type:
    | "preference"
    | "avoid"
    | "care_need"
    | "family_contact"
    | "medical_flag";
  field_key: string; // snake_case topic, /^[a-z][a-z0-9_]{0,63}$/
  field_value: string; // up to 500 characters
  source_excerpt: string; // copied word for word from ClaimedJob.text
}

interface CompletionResult {
  outcome: "completed" | "outdated";
  created: number;
  skipped: number;
}

interface GeneratedHandover {
  generation_id: string; // UUID; reuse it when retrying the same draft
  generator: string;
  patient_id: string;
  outgoing_nurse_id: string; // must be assigned to the patient
  incoming_nurse_id?: string; // must be another assigned nurse
  period_start: string; // ISO 8601 with offset
  period_end: string;
  summary: string; // up to 20,000 characters
  source_observation_ids: string[]; // 1 to 500, all from this patient
  items?: {
    text: string; // up to 11,000 characters
    source_observation_ids: string[]; // at least 1, all listed above
  }[]; // up to 100
}

interface Period {
  period_start: string; // ISO 8601 with offset; included
  period_end: string; // not included
}

interface NoteEmbedding {
  observation_id: string;
  revision_id: string | null; // null: the original note
  model: string; // up to 100 characters
  embedding: number[]; // exactly 768 numbers, not all zero
}

interface NoteToEmbed {
  observation_id: string;
  revision_id: string | null;
  text: string;
  language: string;
}

interface Page {
  limit: number; // at most 100
  offset: number;
}
```

### Service functions

```ts
// Automation: trusted code, no user involved
claimJobs(limit?: number): Promise<ClaimedJob[]>;
completeJob(lease: JobLease, output: unknown): Promise<CompletionResult>;
failJob(
  lease: JobLease,
  failure: { message: string; retryable?: boolean } // retryable defaults to true
): Promise<"pending" | "failed">;
requeueFailedJob(jobId: string): Promise<boolean>;
requeueFailedJobs(): Promise<number>; // all of them, after an outage
saveGeneratedHandover(input: unknown): Promise<Handover>;

// Embeddings: trusted code, from src/services/embedding.service.ts
saveNoteEmbedding(input: NoteEmbedding): Promise<boolean>; // false: already saved
listNotesToEmbed(model: string, limit?: number): Promise<NoteToEmbed[]>;

// Retrieval: always on behalf of a signed-in user
openPatientScope(user: AuthUser, patientId: string): Promise<PatientScope>;

interface PatientScope {
  patientId: string;
  listNotes(page: Page, period?: Period): Promise<Observation[]>;
  getNote(observationId: string): Promise<Observation & { revisions: Revision[] }>;
  listConfirmedFacts(page: Page, period?: Period): Promise<CardField[]>;
  listPendingFacts(page: Page, period?: Period): Promise<CardField[]>;
  listRejectedFacts(page: Page, period?: Period): Promise<CardField[]>;
  searchNotes(query: string, page: Page): Promise<Observation[]>;
  searchSimilarNotes(
    model: string,
    embedding: number[],
    page: Page
  ): Promise<(Observation & { distance: number })[]>;
}
```

`openPatientScope` checks access once, so open a new scope for each request and don't cache it. Its methods take no patient ID, which means retrieval code can't reach another patient by mistake.

A `period` selects notes that were observed, saved or corrected in it, and facts whose source note was. To label a note from its times:

- `observed_at` before the period and `created_at` inside it: a late entry
- both before the period: an older note that was corrected during it

Use rejected facts only to warn that part of their source note was judged wrong. Never present their values as true.

The same note can appear in two handovers, for example when it is observed in one shift and saved in the next. Each call returns at most 100 records, so read further pages until one comes back short.

### Worker example

```ts
for (const job of await claimJobs(1)) {
  let output;
  try {
    output = await extractFacts(job.text, job.language); // yours
  } catch {
    await failJob(job, { message: "Extraction request failed" });
    continue;
  }
  try {
    await completeJob(job, output);
  } catch (error) {
    if (error instanceof HttpError && error.status === 409) continue; // lease lost
    const invalid = error instanceof HttpError && error.status === 400;
    await failJob(job, {
      message: invalid ? error.message : "Could not store results",
    });
  }
}
```

## 5. Payload examples

Claimed job:

```json
{
  "job_id": "50000000-0000-4000-8000-000000000001",
  "lease_token": "0b0c5d6e-5a0f-4a52-9f0e-1f1a2b3c4d5e",
  "lease_expires_at": "2026-01-01T10:10:00.000Z",
  "attempt": 1,
  "max_attempts": 3,
  "patient_id": "10000000-0000-4000-8000-000000000004",
  "observation_id": "20000000-0000-4000-8000-000000000005",
  "revision_id": null,
  "text": "Ahmed prefers conversations in Hindi. He requested a quiet room during afternoon rest.",
  "language": "en",
  "observed_at": "2026-01-01T05:00:00.000Z"
}
```

Output for `completeJob`:

```json
{
  "generator": "extractor@1",
  "candidates": [
    {
      "field_type": "preference",
      "field_key": "conversation_language",
      "field_value": "Hindi",
      "source_excerpt": "prefers conversations in Hindi"
    }
  ]
}
```

Result:

```json
{ "outcome": "completed", "created": 1, "skipped": 0 }
```

Unknown properties are rejected, including `status`, `patient_id` and confidence scores. If any candidate is invalid, nothing from that output is stored.

## 6. Duplicates, corrections and conflicts

**Skipped candidates.** A candidate is skipped if the patient already has the same type, key and value (ignoring case) that is:

- pending or confirmed, or
- rejected, when it came from the same note. A new note may propose it again.

**Corrected notes.**

- If a note is corrected while its job is running, `completeJob` stores nothing and returns `outdated`. The correction has its own job.
- When the correction's job completes, facts from earlier versions that are still pending become `superseded`. Confirmed facts are left alone.
- `source_is_current: false` in the card-field list means the note has changed since the fact was drawn from it.

**Conflicts.** Two facts conflict when they share a type and key but have different values. The new one stays pending, and the API shows the confirmed one beside it as `conflicting_field`. This only works if keys are consistent: always use `bedtime_drink`, not `night_drink` one day and `drink_before_bed` the next.

For `food_` and `drink_` keys, a `preference` and an `avoid` with the same key also conflict, whatever their values. Confirming one replaces the other.

**Key names**, agreed with the RAG developer:

| Type | One per patient | Can have several |
|---|---|---|
| `preference` | `preferred_name`, `conversation_language`, `bedtime_drink`, `bath_time`, `sleep_light`, `room_window`, `seating_place` | `food_<item>`, `drink_<item>`, `music_<kind>`, `activity_<name>`, `calming_<thing>` |
| `avoid` | `noise`, `bright_light` | `food_<item>`, `drink_<item>`, `activity_<name>`, `topic_<name>`, `trigger_<thing>` |
| `care_need` | `walking`, `bathing`, `dressing`, `eating`, `toileting`, `hearing`, `vision`, `communication`, `sleep`, `memory` | `equipment_<name>`, `pain_<body_part>` |
| `family_contact` | `emergency_contact`, `visit_pattern` | `contact_<relation>` |
| `medical_flag` | `fall_risk`, `swallowing_risk` | `allergy_<name>`, `medication_<name>`, `condition_<name>`, `diet_<name>` |

- The part in `< >` is a short, singular English name, even for Hindi or Telugu notes: `food_egg`, not `food_eggs`.
- A medicine's dose goes in the value, not the key, so a changed dose shows as a conflict.
- Anything drunk uses `drink_`, including `drink_tea`, `drink_coffee` and `drink_milk`. There is no `tea_coffee` key.
- Each diet restriction has its own key, such as `diet_diabetic` and `diet_soft`.
- For a food or drink allergy, also propose `avoid` with the matching `food_` or `drink_` key. Otherwise a liking for it shows no conflict.
- If two contacts share a relation, add the name: `contact_daughter_meena`.

## 7. Provenance and citations

Each generated fact records:

| Column | Meaning |
|---|---|
| `source_observation_id` | The note |
| `source_revision_id` | The exact version; NULL for the original |
| `source_excerpt` | The supporting words, checked against that version |
| `processing_job_id` | The job that produced it |

The backend fills in the IDs from the job. The excerpt must appear in `ClaimedJob.text` with the same wording and capitals; only whitespace may differ. This check catches invented quotes, but it can't tell whether the value really follows from the excerpt. That is what nurse review is for.

Every RAG answer should:

- cite `observation_id` and `revision_id` for each claim taken from a note, and the card field's `id` for each confirmed fact. In `Observation` results the note's ID is `id`.
- quote `current_text`, not `raw_transcript`, when the note has been corrected
- never present a pending fact as established
- say so when nothing relevant was found

Generated changes appear in `audit_logs` with a NULL `actor_id`. The actions are `card_field.proposed`, `card_field.superseded` and `handover.created`, and `new_values.generator` names the model.

## 8. Full-text search

`searchNotes` accepts web-style queries: `warm milk` (all words), `milk or water`, `"warm milk"`, `-coffee`. It searches the current text of each note and returns matches newest first; ranking is yours.

- The `simple` configuration is used because notes are in several languages. It does no stemming, so `walk` does not match `walking`.
- All words must match, so pass key terms rather than a whole question, or join them with `or`.
- Results are always limited to one patient. PostgreSQL normally finds them through the patient index; the GIN indexes help only queries that match their exact expression.

### Vector search

- **Saving:** the worker calls `saveNoteEmbedding` for the version it processed. Saving the same version and model again changes nothing, so retries are safe. The backend fills in the patient.
- **Catching up:** `listNotesToEmbed` returns current note versions without a vector from the model, newest first, across all patients. Use it for notes saved before embedding began or after a failure.
- **Searching:** `searchSimilarNotes` compares only the scoped patient's current note versions. `distance` is the cosine distance: 0 is closest, 2 is furthest. A note whose latest correction has no vector yet is left out, so combine this with `searchNotes`.
- **Models:** vectors from different models can't be compared. Use the same `model` name for saving and searching.
- **Enabling pgvector:** a superuser runs `CREATE EXTENSION vector;` once in each database, including `aaram_test`. Then run `npm run migrate`. Until then, migration 007 is reported as waiting and the functions above fail.

## 9. Example SQL

Use the service functions where possible. If the worker can't run in Node.js, use these queries for the queue, but agree first on how it will store results: `completeJob` does checks that plain SQL would skip.

Claim jobs (`$1` = limit):

```sql
WITH claimed AS (
  UPDATE processing_jobs
  SET status = 'processing', attempts = attempts + 1, started_at = NOW(),
      lease_token = gen_random_uuid(),
      lease_expires_at = NOW() + INTERVAL '10 minutes'
  WHERE id IN (
    SELECT id FROM processing_jobs
    WHERE job_type = 'structure_note'
      AND attempts < max_attempts
      AND ((status = 'pending' AND available_at <= NOW())
        OR (status = 'processing' AND lease_expires_at <= NOW()))
    ORDER BY available_at, id
    LIMIT $1
    FOR UPDATE SKIP LOCKED
  )
  RETURNING *
)
SELECT c.id AS job_id, c.lease_token, o.patient_id, c.observation_id,
       c.revision_id, COALESCE(r.revised_text, o.raw_transcript) AS text
FROM claimed c
JOIN observations o ON o.id = c.observation_id
LEFT JOIN observation_revisions r ON r.id = c.revision_id;
```

Record a failure (`$1` = job, `$2` = lease token, `$3` = message). No returned row means the lease was lost:

```sql
UPDATE processing_jobs
SET status = CASE WHEN attempts < max_attempts THEN 'pending' ELSE 'failed' END,
    available_at = NOW()
      + INTERVAL '30 seconds' * LEAST(120, POWER(8, attempts - 1)),
    error_message = $3, lease_token = NULL, lease_expires_at = NULL
WHERE id = $1 AND lease_token = $2 AND status = 'processing'
RETURNING status;
```

Search one patient's current notes (`$1` = patient, `$2` = query). Check the user's access first:

```sql
SELECT o.id AS observation_id, r.id AS revision_id,
       COALESCE(r.revised_text, o.raw_transcript) AS text, o.observed_at
FROM observations o
LEFT JOIN LATERAL (
  SELECT id, revised_text FROM observation_revisions
  WHERE observation_id = o.id
  ORDER BY revision_number DESC
  LIMIT 1
) r ON TRUE
WHERE o.patient_id = $1
  AND to_tsvector('simple', COALESCE(r.revised_text, o.raw_transcript))
      @@ websearch_to_tsquery('simple', $2)
ORDER BY o.observed_at DESC;
```

Confirmed facts with their sources (`$1` = patient):

```sql
SELECT id, field_type, field_key, field_value,
       source_observation_id, source_revision_id, source_excerpt
FROM card_fields
WHERE patient_id = $1 AND status = 'confirmed'
ORDER BY field_type, field_key;
```

Queue health:

```sql
SELECT status, COUNT(*) AS jobs, MIN(created_at) AS oldest
FROM processing_jobs
GROUP BY status;
```

## 10. Errors

Service functions throw `HttpError` (from `src/errors.ts`) with a `status` and a safe message.

| Status | Meaning | What to do |
|---|---|---|
| 400 | Invalid output or input; the message names the field | `failJob`; the model may do better on a retry |
| 404 | No such record, or the user has no access | Tell the user it wasn't found; don't say which |
| 409 from a job function | Lease lost or job already finished | Drop the result; don't call `failJob` |
| 409 from `saveGeneratedHandover` | `generation_id` reused for a different draft | Use a new ID |
| Any other error | Database or unexpected failure | `failJob`; if that fails too, the lease expires and the job is retried |

- Use `retryable: false` only when another attempt can't help, such as an unsupported language.
- **Never put note text or patient details in a failure message or a log.** The message is stored in `error_message`.

## 11. Open decisions

**Agreed and built** (`src/services/assistant.service.ts`):

- `answerQuestion(scope, question)`, called by `POST /patients/{patientId}/questions`.
- `generateHandover(scope, period)`, called by `POST /patients/{patientId}/handovers/generate`. The route adds the nurses and saves the result. `null` means there were no notes in the period, including late ones. An error or timeout must be shown as a failure, never as "nothing recorded". Unconfirmed information starts with "Unconfirmed:" in both the items and the summary.
- The database will run on the `pgvector/pgvector:pg17` image.

**Still open:**

1. **Where the worker runs.** These interfaces assume Node.js with database access. A Python or remote worker would need an authenticated HTTP API, which doesn't exist yet.
2. **Sending notes to an outside LLM provider.** Notes contain patient names and health details. Consent, redaction and the choice of provider must be settled before real data is used.
3. **Lease and retry timings**, once real extraction times are known.
4. **Confirmed facts whose note was later corrected.** They are flagged with `source_is_current: false`, but nobody is prompted to review them.
5. **Repeat evidence.** When a new note supports an existing fact, the candidate is skipped and the extra source isn't recorded.
6. **Reprocessing with a better model.** Only failed jobs can be requeued; completed ones can't.
