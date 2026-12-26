# Connecting the Expo app

For the React Native (Expo, TypeScript) frontend. Endpoint details are in [API_REFERENCE.md](API_REFERENCE.md).

## 1. Start the backend on Windows

In the `server` folder:

```powershell
npm install
npm run migrate
npm run seed
npm run dev
```

Use Node.js 24.24.0 or later. `.env` must exist first; see the setup steps in [BACKEND_STATUS.md](BACKEND_STATUS.md#setup-for-teammates). Never copy backend secrets into the app.

Check it at <http://localhost:3000/api/v1/health>.

## 2. Reach it from a phone

On a phone, `localhost` means the phone itself, so use the computer's address on the local network.

1. **Same network.** Put the phone and computer on the same Wi-Fi.
2. **Find the address.** Run `ipconfig` and take the **IPv4 Address** of the Wi-Fi adapter, for example `192.168.1.20`. Ignore VPN and virtual adapters.
3. **Allow the port.** In PowerShell **as administrator**, once:

   ```powershell
   New-NetFirewallRule -DisplayName "Aaram API (dev)" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3000 -Profile Private
   ```

   The rule applies to networks marked **Private** (Settings > Network & internet > your Wi-Fi). Remove it later with `Remove-NetFirewallRule -DisplayName "Aaram API (dev)"`.
4. **Test in the phone's browser:** `http://192.168.1.20:3000/api/v1/health`. Don't go further until this works.
5. **Configure the app.** In the Expo project's `.env`:

   ```
   EXPO_PUBLIC_API_URL=http://192.168.1.20:3000/api/v1
   ```

   Then restart with `npx expo start --clear`. `EXPO_PUBLIC_` values are visible to anyone with the app, so never put secrets in them.

| Where the app runs | Host to use |
|---|---|
| Physical phone | The computer's IPv4 address |
| Android emulator | `10.0.2.2` |
| Web browser on the same computer | `localhost` |

The backend already listens on all network interfaces and needs no setting for this.

### If it doesn't connect

| Problem | Likely cause |
|---|---|
| Works on the computer, times out on the phone | Firewall rule missing, or the network is marked Public |
| Still times out | A VPN on either device, or Wi-Fi that isolates devices (common on campus and guest networks). Use a phone hotspot |
| Worked yesterday | The computer's address changed; run `ipconfig` again |
| Fails at once on an iPhone | Local Network permission is off for Expo Go |
| Works in Expo Go but not in an installed build | Release builds block plain `http`. Use an HTTPS server |
| `expo start --tunnel` doesn't help | It tunnels the app's code, not this API |

Plain `http` isn't encrypted. Use only the synthetic demo data this way.

## 3. API client

```sh
npx expo install expo-secure-store expo-crypto
```

`src/api/client.ts`:

<!-- check:client.ts -->
```ts
import * as SecureStore from "expo-secure-store";

const BASE_URL = process.env.EXPO_PUBLIC_API_URL;
const TOKEN_KEY = "aaram_token";
const TIMEOUT_MS = 15_000;
const AI_TIMEOUT_MS = 45_000;

/** status is 0 when no response arrived. */
export class ApiError extends Error {
  readonly status: number;
  readonly details?: unknown;
  readonly retryAfter?: number;

  constructor(
    status: number,
    message: string,
    details?: unknown,
    retryAfter?: number
  ) {
    super(message);
    this.status = status;
    this.details = details;
    this.retryAfter = retryAfter;
  }
}

let onSignedOut = () => {};

/** Called when the server no longer accepts the token. */
export function setSignedOutHandler(handler: () => void) {
  onSignedOut = handler;
}

export const saveToken = (token: string) =>
  SecureStore.setItemAsync(TOKEN_KEY, token);

export const clearToken = () => SecureStore.deleteItemAsync(TOKEN_KEY);

export const hasToken = async () =>
  (await SecureStore.getItemAsync(TOKEN_KEY)) !== null;

export async function api<T>(
  method: "GET" | "POST" | "PATCH",
  path: string,
  body?: object,
  timeoutMs = TIMEOUT_MS
): Promise<T> {
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers["Content-Type"] = "application/json";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  let text: string;

  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    text = await response.text(); // empty after logout
  } catch {
    throw new ApiError(0, "Cannot reach the server");
  } finally {
    clearTimeout(timer);
  }

  let data;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    throw new ApiError(response.status, "Unexpected response from the server");
  }

  if (!response.ok) {
    // A failed login is also a 401, but there is no session to end.
    if (response.status === 401 && token) {
      await clearToken();
      onSignedOut();
    }
    throw new ApiError(
      response.status,
      data?.error ?? "Request failed",
      data?.details,
      Number(response.headers.get("Retry-After")) || undefined
    );
  }

  return data as T;
}
```

`expo-secure-store` doesn't work in a web browser. If you also target web, choose separate storage for it. Never keep tokens in AsyncStorage.

## 4. Types

Write them by hand as below, or generate them all from the spec:

```sh
npx openapi-typescript ../server/docs/openapi.yaml -o src/api/schema.d.ts
```

`src/api/types.ts`:

<!-- check:types.ts -->
```ts
export interface User {
  id: string;
  full_name: string;
  email: string;
  role: "nurse" | "admin";
}

export interface Patient {
  id: string;
  patient_code: string;
  full_name: string;
  date_of_birth: string | null; // "1948-05-12"
  room_number: string | null;
  preferred_language: string | null;
  photo_ref: string | null;
  is_active: boolean;
}

export interface Assignment {
  id: string;
  patient_id: string;
  nurse_id: string;
  nurse_name: string;
  assigned_at: string;
  ended_at: string | null;
}

export type ProcessingStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | null;

export interface Observation {
  id: string;
  patient_id: string;
  author_id: string;
  author_name: string;
  capture_type: "voice" | "text";
  raw_transcript: string; // original
  current_text: string; // show this one
  revision_id: string | null;
  revision_number: number; // 0: never corrected
  audio_ref: string | null;
  language: string;
  client_note_id: string;
  observed_at: string;
  created_at: string;
  processing_status: ProcessingStatus;
}

export interface Revision {
  id: string;
  observation_id: string;
  edited_by: string;
  edited_by_name: string;
  revised_text: string;
  revision_number: number;
  edit_reason: string | null;
  created_at: string;
}

export interface ConflictingField {
  id: string;
  field_type: "preference" | "avoid" | "care_need" | "family_contact" | "medical_flag";
  field_value: string;
}

export interface CardField {
  id: string;
  patient_id: string;
  source_observation_id: string;
  source_revision_id: string | null;
  processing_job_id: string | null;
  field_type:
    | "preference"
    | "avoid"
    | "care_need"
    | "family_contact"
    | "medical_flag";
  field_key: string;
  field_value: string;
  source_excerpt: string | null;
  status: "pending" | "confirmed" | "rejected" | "superseded";
  confirmed_by: string | null;
  confirmed_by_name: string | null;
  confirmed_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Lists only; confirm and reject return a plain CardField. */
export interface ListedCardField extends CardField {
  source_is_current: boolean;
  conflicting_field: ConflictingField | null;
}

export interface Handover {
  id: string;
  patient_id: string;
  outgoing_nurse_id: string;
  outgoing_nurse_name: string;
  incoming_nurse_id: string | null;
  incoming_nurse_name: string | null;
  period_start: string;
  period_end: string;
  summary: string;
  status: "draft" | "confirmed" | "acknowledged";
  is_generated: boolean;
  confirmed_at: string | null;
  acknowledged_at: string | null;
  created_at: string;
  source_observation_ids: string[];
  /** The points of a generated draft; empty otherwise. */
  items: { text: string; source_observation_ids: string[] }[];
}

export interface Answer {
  text: string;
  enough_information: boolean;
  /** Warn the nurse when true. */
  uses_unconfirmed: boolean;
  citations: {
    observation_id: string;
    revision_id: string | null;
    card_field_id: string | null;
    category: string | null;
    text: string;
    rejected: string[];
    observed_at: string;
    author_name: string;
    status: "confirmed" | "unconfirmed";
  }[];
  conflicts: {
    card_field_ids: string[];
    observation_ids: string[];
    texts: string[];
  }[];
}

export interface Visitor {
  id: string;
  patient_id: string;
  recorded_by: string;
  recorded_by_name: string;
  full_name: string;
  relationship: string | null;
  visit_purpose: string | null;
  caption: string | null;
  photo_ref: string | null;
  voice_message_ref: string | null;
  consent_given: boolean;
  consent_at: string | null;
  visited_at: string;
  created_at: string;
  check_status: "not_checked" | "waiting" | "approved" | "refused";
  check_method: "email" | "phone" | null;
  check_contact_name: string | null;
  checked_by_name: string | null;
  checked_at: string | null;
  check_email_sent_at: string | null;
  check_expires_at: string | null;
}
```

## 5. Calls

`src/api/aaram.ts`:

<!-- check:aaram.ts -->
```ts
import * as Crypto from "expo-crypto";
import { ApiError, api, clearToken, hasToken, saveToken } from "./client";
import type {
  Assignment,
  CardField,
  ConflictingField,
  Handover,
  ListedCardField,
  Observation,
  Patient,
  Revision,
  User,
} from "./types";

// Session

export async function login(email: string, password: string): Promise<User> {
  await clearToken();
  const result = await api<{ token: string; user: User }>(
    "POST",
    "/auth/login",
    { email, password }
  );
  await saveToken(result.token);
  return result.user;
}

/** At startup. Null: show the login screen. Throws if the server is offline. */
export async function restoreSession(): Promise<User | null> {
  if (!(await hasToken())) return null;
  try {
    return (await api<{ user: User }>("GET", "/auth/me")).user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export async function logout(): Promise<void> {
  try {
    await api<void>("POST", "/auth/logout");
  } catch {
    // Sign out on this phone even if the server cannot be reached.
  } finally {
    await clearToken();
  }
}

// Patients

export const listPatients = async (offset = 0) =>
  (await api<{ patients: Patient[] }>("GET", `/patients?offset=${offset}`))
    .patients;

export const listAssignedNurses = async (patientId: string) =>
  (
    await api<{ assignments: Assignment[] }>(
      "GET",
      `/patients/${patientId}/assignments`
    )
  ).assignments;

// Observations

export interface NoteDraft {
  capture_type: "voice" | "text";
  raw_transcript: string;
  language: string;
  client_note_id: string;
  observed_at: string;
}

/** Create once, when the nurse finishes the note, and keep it until sent. */
export const newNoteDraft = (
  capture_type: NoteDraft["capture_type"],
  raw_transcript: string,
  language = "en"
): NoteDraft => ({
  capture_type,
  raw_transcript,
  language,
  client_note_id: Crypto.randomUUID(),
  observed_at: new Date().toISOString(),
});

/** Safe to repeat with the same draft. */
export const sendNote = async (patientId: string, draft: NoteDraft) =>
  (
    await api<{ observation: Observation }>(
      "POST",
      `/patients/${patientId}/observations`,
      draft
    )
  ).observation;

export const listNotes = async (patientId: string, offset = 0) =>
  (
    await api<{ observations: Observation[] }>(
      "GET",
      `/patients/${patientId}/observations?offset=${offset}`
    )
  ).observations;

export const getNote = async (patientId: string, noteId: string) =>
  (
    await api<{ observation: Observation & { revisions: Revision[] } }>(
      "GET",
      `/patients/${patientId}/observations/${noteId}`
    )
  ).observation;

export const correctNote = async (
  patientId: string,
  noteId: string,
  revised_text: string,
  edit_reason?: string
) =>
  (
    await api<{ revision: Revision }>(
      "POST",
      `/patients/${patientId}/observations/${noteId}/revisions`,
      { revised_text, edit_reason }
    )
  ).revision;

// Preference card

export const listCardFields = async (
  patientId: string,
  status: "confirmed" | "pending"
) =>
  (
    await api<{ card_fields: ListedCardField[] }>(
      "GET",
      `/patients/${patientId}/card-fields?status=${status}`
    )
  ).card_fields;

export const confirmCardField = async (
  patientId: string,
  fieldId: string,
  supersedes?: string
) =>
  (
    await api<{ card_field: CardField }>(
      "POST",
      `/patients/${patientId}/card-fields/${fieldId}/confirm`,
      { supersedes }
    )
  ).card_field;

export const rejectCardField = async (patientId: string, fieldId: string) =>
  (
    await api<{ card_field: CardField }>(
      "POST",
      `/patients/${patientId}/card-fields/${fieldId}/reject`
    )
  ).card_field;

/** The confirmed fact behind a 409 from confirmCardField, if there is one. */
export function conflictFrom(error: unknown): ConflictingField | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null;
  const details = error.details as
    | { conflicting_field?: ConflictingField }
    | undefined;
  return details?.conflicting_field ?? null;
}

// Handovers

export interface HandoverDraft {
  period_start: string;
  period_end: string;
  summary: string;
  source_observation_ids: string[];
  incoming_nurse_id?: string;
}

export const createHandover = async (patientId: string, draft: HandoverDraft) =>
  (
    await api<{ handover: Handover }>(
      "POST",
      `/patients/${patientId}/handovers`,
      draft
    )
  ).handover;

/**
 * Make generation_id once per draft and reuse it when retrying.
 * Returns null when nothing was recorded in the period.
 */
export const generateHandover = async (
  patientId: string,
  request: {
    generation_id: string;
    period_start: string;
    period_end: string;
    incoming_nurse_id?: string;
  }
) =>
  (
    await api<{ handover: Handover | null }>(
      "POST",
      `/patients/${patientId}/handovers/generate`,
      request,
      AI_TIMEOUT_MS
    )
  ).handover;

// Questions

export const askQuestion = async (patientId: string, question: string) =>
  (
    await api<{ answer: Answer }>(
      "POST",
      `/patients/${patientId}/questions`,
      { question },
      AI_TIMEOUT_MS
    )
  ).answer;

export const listHandovers = async (patientId: string, offset = 0) =>
  (
    await api<{ handovers: Handover[] }>(
      "GET",
      `/patients/${patientId}/handovers?offset=${offset}`
    )
  ).handovers;

export const advanceHandover = async (
  patientId: string,
  handoverId: string,
  step: "confirm" | "acknowledge"
) =>
  (
    await api<{ handover: Handover }>(
      "POST",
      `/patients/${patientId}/handovers/${handoverId}/${step}`
    )
  ).handover;
```

## 6. Flows

### Session

1. At startup call `restoreSession()`. If it throws, offer to retry; keep the token.
2. Call `setSignedOutHandler` once, to go to the login screen when the token expires (after 8 hours) or is cancelled.
3. On a login `429`, disable the button for `error.retryAfter` seconds.

### Notes

1. Build the note once with `newNoteDraft`. For voice, let the nurse check the transcript first, because the original can't be changed later. Speech-to-text happens in the app; the API receives only text.
2. Call `sendNote`.
3. If `error.status` is `0` or `500`, keep the draft and send **the same object** again later. A new `client_note_id` would create a duplicate.
4. Show `current_text`. When `revision_number > 0`, label it "Corrected" and offer the history from `getNote`.
5. Treat `processing_status` as a small hint. Don't wait for `completed`: the worker that processes notes may not be running.

Unsent drafts contain patient information. If you store them on the phone, use encrypted storage and delete them once sent.

### Preference card

1. Show `listCardFields(id, "confirmed")` as the card.
2. Show `"pending"` separately as "Needs review", always with `source_excerpt`. **Never present pending facts as established.**
3. If `conflicting_field` is set, ask: "Replace *Warm milk* with *Warm water*?" The two can have different types, such as a liked drink that should now be avoided, so show each `field_type` too. Only after a yes, call `confirmCardField(patientId, field.id, field.conflicting_field.id)`.
4. If confirming throws, check `conflictFrom(error)`. If it returns a fact, someone confirmed it in the meantime; ask again with that value. On any other `409`, reload the list.
5. If `source_is_current` is `false`, warn that the note has since been corrected.

### Handovers

Decide which button to show from the handover and the signed-in user:

| Status | Show | To |
|---|---|---|
| `draft` | Confirm | `outgoing_nurse_id` |
| `confirmed` | Acknowledge | `incoming_nurse_id`, or any other nurse if it is `null` |
| `acknowledged` | Nothing | |

- Offer incoming nurses from `listAssignedNurses`, without the signed-in nurse.
- Mark drafts with `is_generated: true` as written by automation.
- Drafts can't be edited, so let the nurse review the text before calling `createHandover`.
- `createHandover` can create duplicates. Disable the button while sending. After a lost connection, check `listHandovers` before trying again.

### Which requests can be repeated

| Request | Safe to repeat? |
|---|---|
| Any `GET` | Yes |
| `sendNote` with the same draft | Yes |
| Correct, confirm, reject, acknowledge | Yes; a `409` can mean the first attempt worked. Reload to check |
| Create handover or visitor | No; check the list first |

## 7. Trying it out

- Demo accounts are listed in [API_REFERENCE.md](API_REFERENCE.md#demo-accounts). `anjali@aaram.test` with patient P001 has notes, confirmed and pending facts with a conflict, and a handover to acknowledge.
- Import `Aaram.postman_collection.json` into Postman, set `baseUrl` if needed, and run the login requests first.
- Notes, corrections and audit entries are permanent, even in development.

In a web browser, development mode accepts any origin. In production, the web app's address must be listed in the backend's `CORS_ORIGINS`. Native apps aren't affected.
