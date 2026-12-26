# Backend status

Reviewed on 26 December 2026. **Ready for hackathon integration with synthetic data, once the blockers below are cleared. Not production-ready**, and not to be used with real patient information.

## Blockers

Nothing blocks the existing API. Before vector search can be used, one thing is needed:

- **pgvector isn't installed** on the development PostgreSQL server, so embeddings can't be stored there. Migration 007 waits until it is enabled. The agreed replacement is the `pgvector/pgvector:pg17` image.

## Completed

Covered by automated tests unless listed under [Not tested](#not-tested).

- **Authentication:** login with bcrypt, 8-hour tokens, logout, login rate limiting; disabled accounts are blocked at once
- **Patients:** list, read, create, update, deactivate; nurse assignments
- **Observations:** voice transcripts and typed notes, safe retries, corrections, permanent originals
- **Card fields:** review of proposed facts, conflict handling (including a food or drink both liked and avoided), source references
- **Handovers:** draft, confirm, acknowledge, with source notes
- **Visitors:** records, with consent required for media references; a first contact who confirms by email or phone that they know a new visitor
- **Automation support:** job queue, storage of proposed facts, handover points with their notes, storage of note embeddings, patient-scoped reading, text search and vector search ([RAG_INTEGRATION.md](RAG_INTEGRATION.md))
- **Audit log:** every change to patient records, written in the same transaction as the change

## Test results

### Passed

**With the RAG code, its routes and the worker**, on Node.js 26.15.1 and `pgvector/pgvector:pg17`: type checking passed, and `npm test` passed all 295 tests with none skipped. These tests use a fake AI.

The RAG developer also ran the server and worker with the real AI and invented patients. New notes got suggested facts and embeddings, a food someone likes was flagged against an allergy to it, and questions and handover drafts worked.

**With the RAG code and its routes, before the worker**, on Node.js 26.15.1 and PostgreSQL 19 without pgvector: type checking and the build passed, and `npm test` passed 268 tests. The 7 vector tests were skipped. These tests use a fake AI.

**Before the RAG code**, with migration 007, on Node.js 26.15.1:

| Check | Result |
|---|---|
| `npm run typecheck` and `npm run build` | Passed |
| `npm test` on a temporary PostgreSQL 16.15 server with pgvector 0.8.6 | 236 of 236 tests in 17 files, before the last small change |
| `npm test` on the development server, PostgreSQL 19 without pgvector | 234 passed; the 4 vector tests were skipped |

PostgreSQL 17.6 passed all 230 tests that existed before migration 007.

**Earlier code**, before migration 006:

| Check | Node.js | Database | Result |
|---|---|---|---|
| Full test suite | 24.24.0 | `aaram_test` on a temporary PostgreSQL 19 server | 227 of 227 tests in 16 files, in all 15 runs |
| Full test suite | 24.14.1 | Same | 227 of 227, in all 7 runs |
| `npm audit` | 24.24.0 | None | 0 known vulnerabilities |

### Failed

All with the earlier code on Node.js 24.15.0, which is no longer used on the development computer.

| Check | Node.js | Result |
|---|---|---|
| `npm test` on the development server | 24.15.0 | Stopped before any test: `aaram_test` didn't exist. Now created |
| Full test suite, final code | 24.15.0 | 4 of 12 runs failed. In each, one or two test files didn't finish; no test reported a wrong result |
| Full test suite under deliberate heavy load | 24.15.0 | Many runs failed from crashes, timeouts, and lack of disk space |

The crashes have exit code `3221226505`. They stopped when only the Node.js version changed, so 24.15.0 is the likely cause. The exact fault inside Node.js wasn't found.

The compiled server was also stressed on 24.15.0. Three copies answered about 293,000 requests without crashing. Two of those requests returned `500` with an "out of memory" error while the computer was short of memory.

### Not tested

- The setup steps from start to finish on a teammate's computer
- PostgreSQL versions other than 16, 17 and 19, and operating systems other than Windows
- The Expo app on a phone or emulator
- The Postman collection and the frontend client code since this review's fixes; both passed before them
- The worker over many hours, or through a real AI outage; tests simulate failures
- HTTPS, a reverse proxy, or any hosted deployment
- Long-running use, large amounts of data, and backup and restore

### What the tests cover

| Area | Tested in |
|---|---|
| Connectivity, repeated migrations and seeds, failed migrations | `database.test.ts` |
| Login, invalid and expired tokens, disabled accounts | `auth.test.ts`, `security.test.ts` |
| Access without a token or assignment, for every endpoint | `security.test.ts`, `patient-access.test.ts` |
| Reaching records through another patient, SQL injection | `security.test.ts` |
| Rate limiting | `login-rate-limit.test.ts` |
| Safe retries, permanent originals, revisions | `observations.test.ts` |
| Job claiming, retries, duplicates, proposed facts | `automation.test.ts` |
| Question and handover generation routes | `assistant.test.ts` |
| Speech-to-text route | `transcriptions.test.ts` |
| RAG functions | `rag.test.ts` |
| Worker: suggesting facts from notes, retries | `worker.test.ts` |
| Note embeddings and vector search | `embeddings.test.ts` |
| Confirming, rejecting, conflicts | `card-fields.test.ts` |
| Handover steps and sources | `handovers.test.ts` |
| First contact and visitor checks (fake email) | `visitor-checks.test.ts` |
| Rollback, lost connections, simultaneous requests, odd input | `robustness.test.ts` |
| Documents matching the API | `api-contract.test.ts` |
| Everything else | `config`, `patient-scope`, `patients-admin`, `seed` and `visitors` tests |

### Fixed in this review

| Problem | Effect |
|---|---|
| A database connection lost during a transaction raised an unhandled error | Could stop the whole server |
| Tests ran inside `aaram_dev` | They now require `aaram_test` and refuse any other database |
| Migration checks depended on line endings | `npm run migrate` could fail after Git converted a file |
| Some valid time zone offsets were refused by PostgreSQL | `500` instead of saving |
| Text with broken Unicode was altered when stored | Misleading `409`; now `400` |
| Signed tokens with malformed IDs reached the database | `500` instead of `401` |
| Database connection errors were logged with connection internals | Unsafe logging |
| Two different messages for an invalid patient ID | Inconsistent responses |

No hardcoded secrets or missing access checks were found. Database queries use parameters throughout. The only passwords in the code are for the synthetic demo accounts.

## Endpoints

Under `/api/v1`. Details are in [API_REFERENCE.md](API_REFERENCE.md).

| Method | Path | Access |
|---|---|---|
| GET | `/health` | Public |
| POST | `/auth/login` | Public, rate limited |
| POST | `/auth/logout` | Signed in |
| GET | `/auth/me` | Signed in |
| GET | `/nurses` | Administrator |
| GET | `/patients` | Signed in; accessible patients only |
| POST | `/patients` | Administrator |
| GET | `/patients/{patientId}` | Patient access |
| PATCH | `/patients/{patientId}` | Administrator |
| GET | `/patients/{patientId}/assignments` | Patient access |
| POST | `/patients/{patientId}/assignments` | Administrator |
| POST | `/patients/{patientId}/assignments/{assignmentId}/end` | Administrator |
| GET, POST | `/patients/{patientId}/observations` | Patient access |
| GET | `/patients/{patientId}/observations/{observationId}` | Patient access |
| POST | `/patients/{patientId}/observations/{observationId}/revisions` | Patient access |
| GET | `/patients/{patientId}/card-fields` | Patient access |
| POST | `/patients/{patientId}/card-fields/{fieldId}/confirm` | Patient access |
| POST | `/patients/{patientId}/card-fields/{fieldId}/reject` | Patient access |
| GET | `/patients/{patientId}/handovers` | Patient access |
| POST | `/patients/{patientId}/handovers` | Assigned nurse |
| GET | `/patients/{patientId}/handovers/{handoverId}` | Patient access |
| POST | `/patients/{patientId}/handovers/{handoverId}/confirm` | Outgoing nurse |
| POST | `/patients/{patientId}/handovers/{handoverId}/acknowledge` | Incoming nurse |
| POST | `/patients/{patientId}/handovers/generate` | Assigned nurse; needs the AI settings |
| POST | `/patients/{patientId}/questions` | Patient access; needs the AI settings |
| GET, POST | `/patients/{patientId}/visitors` | Patient access |
| POST | `/patients/{patientId}/visitors/{visitorId}/check-email` | Patient access; needs the email settings |
| POST | `/patients/{patientId}/visitors/{visitorId}/check-phone` | Patient access |
| GET | `/patients/{patientId}/contact` | Patient access |
| PUT | `/patients/{patientId}/contact` | Administrator |
| GET, POST | `/visitor-check/{token}` (not under `/api/v1`) | Anyone with the emailed link |

"Patient access" means an assigned nurse or an administrator.

## Setup for teammates

You need Node.js 24.24.0 or later and PostgreSQL 15 or later. Versions 16, 17 and 19 have been tested. Vector search also needs pgvector; without it everything else works.

1. As the `postgres` user, for example in `psql`, create the user and databases. Choose your own password:

   ```sql
   CREATE ROLE aaram_app LOGIN PASSWORD 'choose-a-password';
   CREATE DATABASE aaram_dev OWNER aaram_app;
   CREATE DATABASE aaram_test OWNER aaram_app;
   ```

2. Copy `.env.example` to `.env`. Fill in `DB_PASSWORD` and `JWT_SECRET`. For the secret, run:

   ```sh
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. In the `server/` folder, install and start:

   ```sh
   npm install
   npm run migrate
   npm run seed
   npm run dev
   ```

4. For vector search, a superuser such as `postgres` runs `CREATE EXTENSION vector;` once in both `aaram_dev` and `aaram_test`. Then run `npm run migrate` again.

5. Check <http://localhost:3000/api/v1/health>, then run `npm test`.

6. For suggested facts and search by meaning, fill in `AI_URL`, `AI_MODEL` and `AI_KEY` in `.env`, then run `npm run worker` in a second terminal. After a long AI outage, once the AI works again, run `npm run worker:requeue` to retry the notes that failed.

After pulling changes, run `npm install` and `npm run migrate`. Never edit a migration that has been applied; add a new one. Never commit `.env`.

`npm test` uses the `.env` connection but always switches to `aaram_test`. Each run creates temporary schemas there and removes them afterwards.

## Known limitations

**Security**

- Traffic isn't encrypted; HTTPS must come from a proxy or host.
- Login limits count per IP address, so they don't stop an attacker who uses many addresses.
- There is no password change or reset, and no multi-factor login.
- Reading patient data and logging in aren't audited, and there is no endpoint to read the audit log.
- Any assigned nurse can correct notes and confirm facts, including medical flags.
- The app's database user owns the tables, so it could remove the rules that make records permanent.
- Nothing is encrypted by the application at rest, and there are no backups or monitoring.

**Features**

- No file upload. Media fields hold only a reference.
- Handover drafts can't be edited, and creating one twice makes two.
- A handover can be stuck if the outgoing nurse loses access before confirming it.
- Visitor consent can't be withdrawn.
- Lists return no totals.

**AI**

A nurse must check every suggested fact against its note, above all medicine doses.

- A suggested medicine can lack its dose when the dose is in another sentence ("Insulin. 10 units at night.") or the medicine is named again without it ("Insulin 10 units. Asked about insulin.").
- If a sentence has two doses, a fact with only one is accepted: "5 mg morning" from "5 mg morning and 10 mg night".
- A medicine without a dose is refused if its sentence has any other number: "Takes insulin and walks 2 km".
- Numbers written as words, such as "ten units", are not checked in facts or handovers. Speech-to-text writes most numbers as digits, but not "half a tablet", nor "one tablet" in Telugu.
- A reply is sometimes cut off. A question then returns `503` and works when asked again; the worker retries notes by itself.

## Integration readiness

| Part | State |
|---|---|
| Expo app | Ready to start. The client code in [FRONTEND_INTEGRATION.md](FRONTEND_INTEGRATION.md) was run against the server before this review, but never on a phone |
| Postman | Ready. Every request was run before this review |
| Automation worker | Ready. Start it with `npm run worker` beside the server; while it isn't running, notes stay `pending`. It needs the same three AI settings as the assistant |
| RAG assistant | Question and handover routes are built. They need `AI_URL`, `AI_MODEL` and `AI_KEY` in `.env`; without them they return `503` |

## Remaining tasks

1. Update Node.js to 24.24.0 or later on every teammate's computer.
2. Create `aaram_test` on every teammate's computer.
3. Review and merge the `feature/backend` branch.
4. Decide whether notes may be sent to an outside AI provider. Use synthetic data until then.
5. Move to a PostgreSQL server with pgvector and enable the extension.
6. Test the Expo app on a real phone over the local network.
7. Decide whether file upload is needed for the demo.
8. Rehearse the demo on the computer that will be used, with free disk space and memory.
