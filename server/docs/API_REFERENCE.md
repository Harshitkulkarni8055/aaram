# Aaram API reference

Describes the API as implemented. The machine-readable version is [openapi.yaml](openapi.yaml). For connecting the Expo app, see [FRONTEND_INTEGRATION.md](FRONTEND_INTEGRATION.md).

- [Basics](#basics)
- [Authentication](#authentication)
- [Who can do what](#who-can-do-what)
- [Errors](#errors)
- [Pagination](#pagination)
- [Patients](#patients) · [Assignments](#assignments) · [Observations](#observations) · [Card fields](#card-fields) · [Handovers](#handovers) · [Questions](#questions) · [Transcriptions](#transcriptions) · [Visitors](#visitors)
- [Processing status](#processing-status)
- [Not available](#not-available)

## Basics

| | |
|---|---|
| Base URL | `http://localhost:3000/api/v1` |
| Version | `v1`, in the path |
| Format | JSON, at most 1 MB per request. [Transcriptions](#transcriptions) take audio instead |

Paths below are relative to the base URL. `GET http://localhost:3000/` (outside the base URL) returns the API's name and version.

**Headers**

| Header | When |
|---|---|
| `Authorization: Bearer <token>` | Every request except `/health` and `/auth/login` |
| `Content-Type: application/json` | Every request with a body |

**Conventions**

- Names use `snake_case`. IDs are UUIDs.
- Send timestamps as ISO 8601 with an offset (`2026-01-05T21:15:00+05:30` or `...Z`). Responses are in UTC.
- `date_of_birth` is a plain date (`1948-05-12`), not a timestamp.
- Text is trimmed. It can't be blank or contain NUL characters.
- Leave optional properties out rather than sending `null`. Only the optional patient properties accept `null`, which clears them.
- Unknown properties are ignored.
- Languages are codes such as `en`, `te` or `en-IN`.
- `photo_ref`, `audio_ref` and `voice_message_ref` are storage keys such as `visitors/mary.jpg`, up to 500 characters. URLs, `..` and leading slashes are rejected. **The API does not upload or serve files.**

### GET /health

No token needed. Returns `200`, or `503` when the database can't be reached.

```json
{ "status": "healthy", "database": "connected", "timestamp": "2026-01-05T09:30:39.071Z" }
```

## Authentication

1. `POST /auth/login` returns a token that lasts 8 hours.
2. Send it as `Authorization: Bearer <token>`.
3. On `401`, delete the token and show the login screen. There are no refresh tokens.
4. `POST /auth/logout` cancels the token at once.

Deactivating an account blocks its tokens immediately.

### Demo accounts

These synthetic accounts are created by `npm run seed`, for development only. The password for all of them is `AaramDemo@123`.

| Email | Role | Assigned patients |
|---|---|---|
| `admin@aaram.test` | Administrator | Can access every active patient |
| `anjali@aaram.test` | Nurse | P001, P002, P003 |
| `priya@aaram.test` | Nurse | P003, P004, P005 |
| `rahul@aaram.test` | Nurse | P001, P005 |
| `inactive@aaram.test` | Nurse | Login always fails; for testing |

### POST /auth/login

| Property | Rules |
|---|---|
| `email` | Required, valid email, up to 254 characters; case doesn't matter |
| `password` | Required, up to 72 bytes |

```json
{ "email": "anjali@aaram.test", "password": "AaramDemo@123" }
```

`200`:

```json
{
  "token": "<jwt>",
  "token_type": "Bearer",
  "expires_in": 28800,
  "user": {
    "id": "00000000-0000-4000-8000-000000000002",
    "full_name": "Anjali Rao",
    "email": "anjali@aaram.test",
    "role": "nurse"
  }
}
```

- `401` is the same for a wrong password, an unknown email and an inactive account.
- `429` follows 5 failed attempts for one account from one IP address, or 100 attempts of any kind from one IP address, within 15 minutes. `Retry-After` gives the seconds to wait.

### GET /auth/me

Returns `{ "user": { ... } }`, with the same `user` as login. Use it at startup to check a stored token.

### POST /auth/logout

No body. Returns `204` with an empty response.

## Who can do what

| Action | Assigned nurse | Other nurse | Administrator |
|---|---|---|---|
| Read a patient and their records | Yes | `404` | Yes |
| Add and correct observations, record visitors | Yes | `404` | Yes |
| Confirm or reject card fields | Yes | `404` | Yes |
| Create a handover | Yes | `404` | `403` |
| Confirm a handover | Outgoing nurse only | `404` | `403` |
| Acknowledge a handover | Incoming nurse only | `404` | `403` |
| Read the first contact, check a visitor | Yes | `404` | Yes |
| Create or update patients, set the first contact, manage assignments, list nurses | `403` | `403` | Yes |

- A patient the user can't access gives the same `404` as one that doesn't exist.
- Inactive patients return `404` everywhere, for everyone. The exceptions are `PATCH /patients/{patientId}` and ending an assignment, which administrators can still do.
- Records are always looked up within the patient in the path. An ID belonging to another patient gives `404`.
- Access ends as soon as an assignment ends, even with a valid token.

## Errors

Every error has this shape:

```json
{ "error": "Invalid capture_type, raw_transcript" }
```

Card-field conflicts add a `details` object. Rely on the status code; the wording of messages may change.

| Status | Meaning | What the app should do |
|---|---|---|
| `400` | Invalid input; the message names the fields | Correct the input |
| `401` | Token missing, expired or cancelled, or account inactive | Show the login screen |
| `403` | The user's role or part in the handover doesn't allow this | Hide or disable the action |
| `404` | Doesn't exist or isn't accessible | Go back and refresh the list |
| `409` | Doesn't fit the record's current state | Reload the record, then decide |
| `413` | Body over 1 MB | Shorten the content |
| `429` | Too many login attempts | Wait for `Retry-After` seconds |
| `500` | Server failure | Offer to retry |
| `503` | Only from `/health`: database unavailable | Offer to retry |

## Pagination

Lists accept `limit` (1–100, default 50) and `offset` (default 0). `GET .../assignments` is the exception and returns everything.

Responses contain no total. Keep raising `offset` by `limit` until a page has fewer than `limit` items. Records added meanwhile can shift the pages, so remove duplicates by `id`.

## Patients

### GET /patients

The active patients the user can access, by name.

```json
{
  "patients": [
    {
      "id": "10000000-0000-4000-8000-000000000001",
      "patient_code": "P001",
      "full_name": "Lakshmi Devi",
      "date_of_birth": "1948-05-12",
      "room_number": "101",
      "preferred_language": "te",
      "photo_ref": null,
      "is_active": true
    }
  ]
}
```

### GET /patients/{patientId}

Returns `{ "patient": { ... } }`.

### POST /patients

Administrators only.

| Property | Rules |
|---|---|
| `patient_code` | Required, unique, 1–32 characters: capital letters, digits and `-` |
| `full_name` | Required, up to 200 characters |
| `date_of_birth` | From 1900-01-01 to today |
| `room_number` | Up to 20 characters |
| `preferred_language` | Language code |
| `photo_ref` | Storage key |

```json
{
  "patient_code": "P-100",
  "full_name": "Asha Patel",
  "date_of_birth": "1949-04-02",
  "room_number": "110",
  "preferred_language": "hi"
}
```

Returns `201` with `{ "patient": { ... } }`, or `409` if the code is taken.

### PATCH /patients/{patientId}

Administrators only. Send at least one of the properties above, or `is_active`. Others stay unchanged.

```json
{ "room_number": "111" }
```

Returns `200` with the full patient.

## Assignments

### GET /patients/{patientId}/assignments

Nurses currently assigned to the patient. Use it to offer a choice of incoming nurse.

```json
{
  "assignments": [
    {
      "id": "bb4bac30-5520-4fe3-bbae-6197ed356b3a",
      "patient_id": "10000000-0000-4000-8000-000000000001",
      "nurse_id": "00000000-0000-4000-8000-000000000002",
      "nurse_name": "Anjali Rao",
      "assigned_at": "2026-01-05T09:30:36.418Z",
      "ended_at": null
    }
  ]
}
```

### POST /patients/{patientId}/assignments

Administrators only. Body: `{ "nurse_id": "<uuid>" }`. Returns `201` with `{ "assignment": { ... } }`, `400` if this isn't an active nurse, or `409` if already assigned.

### POST /patients/{patientId}/assignments/{assignmentId}/end

Administrators only, no body. Returns `200` with the ended assignment, or `404` if it isn't active.

### GET /nurses

Administrators only. Active nurses, by name.

```json
{
  "nurses": [
    {
      "id": "00000000-0000-4000-8000-000000000002",
      "full_name": "Anjali Rao",
      "email": "anjali@aaram.test"
    }
  ]
}
```

## Observations

An observation is a nursing note. Its original text is permanent: notes can't be edited or deleted, only corrected by adding a revision.

```
POST observations  ->  original saved, queued for automation
POST revisions     ->  correction added, queued again, original kept
GET observation    ->  current_text (latest) + raw_transcript (original) + revisions
```

### POST /patients/{patientId}/observations

| Property | Rules |
|---|---|
| `capture_type` | Required: `voice` or `text` |
| `raw_transcript` | Required, up to 10,000 characters |
| `client_note_id` | UUID made by the app, once per note. Optional, but always send it |
| `language` | Default `en` |
| `observed_at` | Default now; at most 5 minutes in the future |
| `audio_ref` | Storage key, only with `voice` |

```json
{
  "capture_type": "voice",
  "raw_transcript": "Lakshmi asked for warm water at bedtime.",
  "language": "en",
  "client_note_id": "3f0c2b8e-7a51-4d0e-9a55-2f1f6f0b9c11",
  "observed_at": "2026-01-05T21:15:00+05:30"
}
```

`201`:

```json
{
  "observation": {
    "id": "7f8f5165-a30d-447a-aa39-55c0926c212d",
    "patient_id": "10000000-0000-4000-8000-000000000001",
    "author_id": "00000000-0000-4000-8000-000000000002",
    "author_name": "Anjali Rao",
    "capture_type": "voice",
    "raw_transcript": "Lakshmi asked for warm water at bedtime.",
    "current_text": "Lakshmi asked for warm water at bedtime.",
    "revision_id": null,
    "revision_number": 0,
    "audio_ref": null,
    "language": "en",
    "client_note_id": "3f0c2b8e-7a51-4d0e-9a55-2f1f6f0b9c11",
    "observed_at": "2026-01-05T15:45:00.000Z",
    "created_at": "2026-01-05T15:45:02.243Z",
    "processing_status": "pending"
  }
}
```

**Retrying safely.** After a timeout or lost connection, send the same body with the same `client_note_id`:

- `200`: it had already been saved. Treat this as success.
- `409`: this ID was used for different text or another patient. The new note was **not** saved; send it with a new ID.

### GET /patients/{patientId}/observations

Newest `observed_at` first. Returns `{ "observations": [ ... ] }` with the shape above.

### GET /patients/{patientId}/observations/{observationId}

The same shape plus `revisions`, oldest first.

### POST /patients/{patientId}/observations/{observationId}/revisions

| Property | Rules |
|---|---|
| `revised_text` | Required: the full corrected text, up to 10,000 characters |
| `edit_reason` | Up to 500 characters |

```json
{
  "revised_text": "Lakshmi asked for lukewarm water at bedtime.",
  "edit_reason": "Clarified temperature"
}
```

`201`:

```json
{
  "revision": {
    "id": "0c3a5949-a980-44ff-b9bf-4cc4526fe6b5",
    "observation_id": "7f8f5165-a30d-447a-aa39-55c0926c212d",
    "edited_by": "00000000-0000-4000-8000-000000000002",
    "edited_by_name": "Anjali Rao",
    "revised_text": "Lakshmi asked for lukewarm water at bedtime.",
    "revision_number": 1,
    "edit_reason": "Clarified temperature",
    "created_at": "2026-01-05T15:50:39.318Z"
  }
}
```

`409` means the text equals the current version. After a lost connection, that usually means the first attempt worked. Anyone with access to the patient can correct a note, not only its author.

## Card fields

Card fields are facts for the patient's preference card. Automation proposes them as `pending`, and a person must confirm them.

```
pending --confirm--> confirmed --replaced by another--> superseded
   |  \
   |   +--its note was corrected and processed again--> superseded
   +--reject--> rejected
```

### GET /patients/{patientId}/card-fields

`status` is `confirmed` (default), `pending`, `rejected` or `superseded`. Sorted by type, then key.

```json
{
  "card_fields": [
    {
      "id": "40000000-0000-4000-8000-000000000003",
      "patient_id": "10000000-0000-4000-8000-000000000001",
      "source_observation_id": "20000000-0000-4000-8000-000000000002",
      "source_revision_id": null,
      "processing_job_id": null,
      "field_type": "preference",
      "field_key": "bedtime_drink",
      "field_value": "Warm water",
      "source_excerpt": "requested warm water instead",
      "status": "pending",
      "confirmed_by": null,
      "confirmed_by_name": null,
      "confirmed_at": null,
      "created_at": "2026-01-05T09:30:36.418Z",
      "updated_at": "2026-01-05T09:30:36.418Z",
      "source_is_current": true,
      "conflicting_field": {
        "id": "40000000-0000-4000-8000-000000000001",
        "field_type": "preference",
        "field_value": "Warm milk"
      }
    }
  ]
}
```

| Property | Meaning |
|---|---|
| `field_type` | `preference`, `avoid`, `care_need`, `family_contact` or `medical_flag` |
| `source_excerpt` | The words in the note that support the fact |
| `source_is_current` | `false` if the note has been corrected since; check it again |
| `conflicting_field` | On a pending fact, the confirmed one it would replace. For `food_` and `drink_` keys, a preference and an avoid also conflict, so check its `field_type` |

The last two appear only in this list, not in confirm and reject responses.

### POST /patients/{patientId}/card-fields/{fieldId}/confirm

With no conflict, send no body. To replace a confirmed fact, name it:

```json
{ "supersedes": "40000000-0000-4000-8000-000000000001" }
```

Returns `200` with `{ "card_field": { ... } }`. The replaced fact becomes `superseded`. If there is a conflict and `supersedes` is missing or wrong, nothing changes and the response is `409`:

```json
{
  "error": "Conflicts with a confirmed fact; name it in supersedes to replace it",
  "details": {
    "conflicting_field": {
      "id": "40000000-0000-4000-8000-000000000001",
      "field_type": "preference",
      "field_value": "Warm milk"
    }
  }
}
```

Show both types and values, and let the nurse choose. Never send `supersedes` without asking. A `409` without `details` means the fact is no longer pending, or `supersedes` was sent when nothing is being replaced; reload the list.

### POST /patients/{patientId}/card-fields/{fieldId}/reject

No body. Returns `200` with the rejected fact, or `409` if it is no longer pending.

## Handovers

```
draft --confirm (outgoing nurse)--> confirmed --acknowledge (incoming nurse)--> acknowledged
```

Handovers can't be edited. To fix a draft, create a new one.

### POST /patients/{patientId}/handovers

Nurses only. The signed-in nurse becomes the outgoing nurse.

| Property | Rules |
|---|---|
| `period_start` | Required; at most 5 minutes in the future |
| `period_end` | Required; not before `period_start`, at most 24 hours in the future |
| `summary` | Required, up to 20,000 characters |
| `source_observation_ids` | Required; up to 500 notes of this patient. May be `[]` |
| `incoming_nurse_id` | Another active nurse assigned to the patient |

```json
{
  "incoming_nurse_id": "00000000-0000-4000-8000-000000000004",
  "period_start": "2026-01-05T14:00:00+05:30",
  "period_end": "2026-01-05T22:00:00+05:30",
  "summary": "Lakshmi settled well after lukewarm water.",
  "source_observation_ids": ["7f8f5165-a30d-447a-aa39-55c0926c212d"]
}
```

`201`:

```json
{
  "handover": {
    "id": "9e42e930-edd7-427a-8ba7-8031a97324e6",
    "patient_id": "10000000-0000-4000-8000-000000000001",
    "outgoing_nurse_id": "00000000-0000-4000-8000-000000000002",
    "outgoing_nurse_name": "Anjali Rao",
    "incoming_nurse_id": "00000000-0000-4000-8000-000000000004",
    "incoming_nurse_name": "Rahul Kumar",
    "period_start": "2026-01-05T08:30:00.000Z",
    "period_end": "2026-01-05T16:30:00.000Z",
    "summary": "Lakshmi settled well after lukewarm water.",
    "status": "draft",
    "is_generated": false,
    "confirmed_at": null,
    "acknowledged_at": null,
    "created_at": "2026-01-05T16:20:39.470Z",
    "source_observation_ids": ["7f8f5165-a30d-447a-aa39-55c0926c212d"],
    "items": []
  }
}
```

`is_generated` is `true` for drafts written by automation. Label them, so the nurse knows to check them before confirming.

Generated drafts may also list their points in `items`, each as `{ "text": "...", "source_observation_ids": ["..."] }`. Show each point with its notes. For drafts created through this endpoint, `items` is always `[]`.

This request has no protection against duplicates. After a lost connection, check the list before sending it again.

### POST /patients/{patientId}/handovers/generate

Nurses only. AI drafts a handover from the notes observed, saved or corrected in the period. **Allow 45 seconds.**

| Property | Rules |
|---|---|
| `generation_id` | Required UUID, made by the app. Reuse it when retrying the same request |
| `period_start`, `period_end` | Required; the same rules as above |
| `incoming_nurse_id` | Another active nurse assigned to the patient |

| Response | Meaning |
|---|---|
| `201` with a handover | The draft was saved |
| `200` with a handover | This `generation_id` was already saved; here it is again |
| `200` with `"handover": null` | Nothing was recorded in the period, and nothing was saved |
| `400` "Too many notes; choose a shorter period" | More than 100 notes |
| `503` | The AI failed. Nothing was saved. Never show this as "nothing recorded" |

Points that no nurse has confirmed start with "Unconfirmed:".

### GET /patients/{patientId}/handovers

Newest first. Returns `{ "handovers": [ ... ] }`.

### GET /patients/{patientId}/handovers/{handoverId}

Returns `{ "handover": { ... } }`.

### POST /patients/{patientId}/handovers/{handoverId}/confirm

Outgoing nurse only, no body. Returns `200` with the handover, `403` for anyone else, or `409` if it isn't a draft.

### POST /patients/{patientId}/handovers/{handoverId}/acknowledge

No body. Only the named incoming nurse can acknowledge. If none was named, any other assigned nurse can, and becomes the incoming nurse. Returns `200` with the handover, `403` for anyone else, or `409` if it isn't confirmed yet or is already acknowledged.

## Questions

### POST /patients/{patientId}/questions

AI answers a question from this patient's notes and facts. Nothing is saved. **Allow 45 seconds.**

```json
{ "question": "What does she drink at bedtime?" }
```

`question` is required, up to 500 characters. `200`:

```json
{
  "answer": {
    "text": "She prefers lukewarm water.",
    "enough_information": true,
    "uses_unconfirmed": true,
    "citations": [
      {
        "observation_id": "7f8f5165-a30d-447a-aa39-55c0926c212d",
        "revision_id": null,
        "card_field_id": null,
        "category": null,
        "text": "Lakshmi settled well after lukewarm water.",
        "rejected": [],
        "observed_at": "2026-01-05T15:00:00.000Z",
        "author_name": "Anjali Rao",
        "status": "unconfirmed"
      }
    ],
    "conflicts": []
  }
}
```

- Always show the citations, so the nurse can check the answer.
- If `uses_unconfirmed` is `true`, show a warning.
- If `enough_information` is `false`, the notes don't answer the question. That doesn't mean the answer is "no".
- `rejected` lists values in that note that a nurse judged wrong.
- `conflicts` lists confirmed facts that a pending one disagrees with. In each, the confirmed side comes first.
- `503` means the AI failed. Show it as an error.

## Transcriptions

### POST /patients/{patientId}/transcriptions

AI turns a short recording into text for the nurse to check. **Nothing is saved**, neither the recording nor the text. To save the note, send the checked text to [observations](#observations). **Allow 45 seconds.**

- **Body:** the recording itself, not JSON or a form. At most 30 seconds and 2 MB.
- **`Content-Type`:** the recording's audio type, such as `audio/mp4` for an `.m4a` file.
- **`?language=`:** optional; `en`, `hi` or `te`. Without it, the language is detected.

`200`:

```json
{ "transcription": { "text": "Gave insulin 10 units before breakfast.", "language": "en" } }
```

The text stays in the language spoken. Spoken numbers are normally written as digits, but the nurse must check every dose.

| Response | Meaning |
|---|---|
| `400` "The recording is empty" | No audio arrived |
| `400` "The recording is too long; use 30 seconds or less" | Record a shorter note |
| `400` "No speech was heard in English, Hindi or Telugu" | Ask the nurse to try again |
| `400` "Invalid language" | Not one of the three languages |
| `413` | Over 2 MB |
| `415` | Not audio, or it could not be read |
| `503` | The AI failed. Let the nurse try again or type the note |

## Visitors

### POST /patients/{patientId}/visitors

| Property | Rules |
|---|---|
| `full_name` | Required, up to 200 characters |
| `relationship` | Up to 100 characters |
| `visit_purpose`, `caption` | Up to 500 characters |
| `photo_ref`, `voice_message_ref` | Storage keys; need `consent_given: true` |
| `consent_given` | Default `false` |
| `visited_at` | Default now; at most 5 minutes in the future |

```json
{
  "full_name": "Mary Thomas",
  "relationship": "Daughter",
  "photo_ref": "visitors/mary-thomas.jpg",
  "consent_given": true
}
```

`201`:

```json
{
  "visitor": {
    "id": "c9e6828f-17be-4d30-a023-3e28050cd197",
    "patient_id": "10000000-0000-4000-8000-000000000005",
    "recorded_by": "00000000-0000-4000-8000-000000000004",
    "recorded_by_name": "Rahul Kumar",
    "full_name": "Mary Thomas",
    "relationship": "Daughter",
    "visit_purpose": null,
    "caption": null,
    "photo_ref": "visitors/mary-thomas.jpg",
    "voice_message_ref": null,
    "consent_given": true,
    "consent_at": "2026-01-05T09:30:39.567Z",
    "visited_at": "2026-01-05T09:30:39.567Z",
    "created_at": "2026-01-05T09:30:39.567Z"
  }
}
```

A media reference without consent gives `400` (`Invalid consent_given`).

### GET /patients/{patientId}/visitors

Latest visit first. Returns `{ "visitors": [ ... ] }`.

### Checking a visitor with the first contact

Each patient can have one first contact. When a visitor is recorded, the server emails that contact a link that works once, for 24 hours. The page behind it, `/visitor-check/{token}`, has a Yes and a No button. The answer appears on the visitor:

| Property | Meaning |
|---|---|
| `check_status` | `not_checked` (there was no first contact), `waiting`, `approved` or `refused` |
| `check_method` | `email` or `phone` once answered |
| `check_contact_name` | Who was asked |
| `checked_by_name` | The nurse who called; `null` for an answer by email |
| `check_email_sent_at` | `null` while waiting means the email was not sent |
| `check_expires_at` | When the link stops working |

An approval means the contact knows that name. It does not prove who is at the door, so check photo ID.

| Request | Body | Result |
|---|---|---|
| `POST /patients/{patientId}/visitors/{visitorId}/check-email` | None | Sends a new link; the earlier one stops working |
| `POST /patients/{patientId}/visitors/{visitorId}/check-phone` | `{ "known": true, "contact_updated_at": "..." }` | Records what the contact said on the phone. Send the `updated_at` of the contact who was called |

Both return `{ "visitor": { ... } }`, and `409` if the contact has already answered, there is no first contact, the contact has changed, or an email was sent less than a minute ago.

### GET, PUT /patients/{patientId}/contact

`GET` returns `{ "contact": { ... } }`, or `null` if none is set. Only an administrator can `PUT`: whoever holds the email address can approve visitors.

```json
{ "full_name": "Suresh Devi", "relationship": "Son", "email": "suresh@example.com", "phone": "+91 98765 43210" }
```

## Processing status

Each observation has a `processing_status` for its **current** version. Correcting a note sets it back to `pending`.

| Value | Meaning |
|---|---|
| `pending` | Waiting, or waiting to be retried |
| `processing` | Being worked on |
| `completed` | Finished; there may be new pending card fields, or none |
| `failed` | Gave up after repeated errors. The note itself is safe |
| `null` | Never queued (some demo notes) |

A separate worker process handles notes. While it isn't running, they stay `pending`, so don't make the user wait for `completed`. There is no endpoint to start or retry processing, and no push notification; reload to see changes.

## Not available

These don't exist yet. Don't build screens that depend on them:

- storing files, photos or recordings
- searching notes directly; use the [questions endpoint](#questions) instead
- refresh tokens, sign-up, password change and reset
- editing or deleting handovers, visitors or observations
- editing card fields or adding them by hand
- withdrawing a visitor's consent
- listing inactive patients, and reading the audit log
- push notifications and live updates
