# Aaram

A nursing handover app for Indian old age homes. A nurse opens it at the start of a shift and sees what changed and who needs attention.

> **Prototype — synthetic data only. Not for clinical use.** All people in the app are invented.

## What it does

- **Home** puts unacknowledged handovers and items that need confirmation first.
- **Quick Note** records a typed or simulated voice note in English, Hindi or Telugu. The original words always stay on screen. Notes in another language offer to switch to the reader's preferred one, but no translation service is connected yet.
- **Patient pages** show confirmed facts, a timeline and, for dementia patients, familiar visitors with a photo and an optional voice message.
- **Sign in and create account** ask for the care home's name and ID. Staff see only their own home.
- **Hand over** moves patients to another nurse, who can acknowledge or reject it. Any nurse can ask for a handover.
- **Central Log** is a timeline of every note and activity in the home. All its staff can read it; only the assigned nurse can change a record.
- Notes are sorted by simple keyword rules. Nothing counts as a fact until a nurse confirms it.

The app runs in two ways:

- **With the server** (`server/`): real sign-in and saved notes, voice notes turned into text, facts suggested by AI, an Ask tab, and handovers drafted by AI. A nurse checks everything AI writes. Each patient can have a first contact, who is asked by email whether they know a new visitor (see below). Sign-up, visitor photos and messages, room editing, moving a patient to another nurse, rejecting a handover and the activity log are not connected yet.
- **On its own**, as described above: sample data in memory, with no network or AI. The sign-in is a placeholder, so do not use a real password. Voice notes use a sample sentence, and everything resets when the app restarts.

## Run it

You need [Node.js](https://nodejs.org) and a phone with an Expo Go version that supports SDK 58. The phone and computer must be on the same Wi-Fi.

```sh
git clone -b final https://github.com/Tribhuvan-26/aaram.git
cd aaram
npm install
npx expo start
```

Scan the QR code with Expo Go on Android, or with the Camera app on iPhone.

### With the server

1. Set up and start the server and its worker: [server/docs/BACKEND_STATUS.md](server/docs/BACKEND_STATUS.md#setup-for-teammates). It needs PostgreSQL with pgvector (for example the `pgvector/pgvector:pg17` Docker image) and a Sarvam AI key.
2. In the main folder, create `.env.local` with the computer's Wi-Fi address:

   ```
   EXPO_PUBLIC_API_URL=http://192.168.1.20:3000/api/v1
   ```

3. Start the app again with `npx expo start --clear`. The demo accounts are in [server/docs/API_REFERENCE.md](server/docs/API_REFERENCE.md#demo-accounts).

Notes, questions and recordings are sent to Sarvam AI, so use made-up patients only.

#### First contact

An administrator sets each patient's first contact (`PUT /patients/{patientId}/contact`, in the Postman collection). When a nurse adds a new visitor, that contact gets an email with a one-use link and answers Yes or No. The nurse can also call them and record the answer, and always checks photo ID.

To send emails, fill in `MAIL_USER`, `MAIL_APP_PASSWORD` and `PUBLIC_URL` in `server/.env`. With a computer's Wi-Fi address in `PUBLIC_URL`, the link opens only on that Wi-Fi.

### On its own

To sign in, tap **Fill in demo details**, or use one of these with the password `aaram-demo`:

| Email | Organization name | Organization ID |
|---|---|---|
| `asha@example.com`, `lakshmi@example.com`, `daniel@example.com` | Aaram Care Home | `AARAM-2026` |
| `farah@example.com` | Shanti Nivas | `SHANTI-2026` |

To switch nurse without signing out, turn on offline mode or reset the demo data, open **More**.

## Check it

```sh
npx tsc --noEmit
npm test
npx expo-doctor
```

## Build an Android APK

This needs a free Expo account.

```sh
npx eas-cli@latest build --platform android --profile preview
```

## Project layout

| Folder | Contents |
|---|---|
| `app/` | Screens (Expo Router) |
| `src/components/` | Navigation bar, shared UI, patient, note and visitor components |
| `src/constants/copy.ts` | All interface text |
| `src/data/` | Types, synthetic seed data and sample transcripts |
| `src/lib/` | Note parser, handover logic, formatting, and their tests |
| `src/store/` | In-memory state (Zustand) |
| `src/api/` | Connection to the server |
| `server/` | The API, database migrations, AI features and their documents |
| `src/theme/` | Colours, type, spacing and motion values |

[FRONTEND.md](FRONTEND.md) is the full design and behaviour spec.

## Status

Built with Expo SDK 58, React Native and TypeScript, for iOS and Android only. It has been checked in a browser preview and, in Expo Go, on one Android phone.
