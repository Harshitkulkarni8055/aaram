# Aaram

A nursing handover app for Indian old age homes. A nurse opens it at the start of a shift and sees what changed and who needs attention.

> **Prototype — synthetic data only. Not for clinical use.** All people in the app are invented.

## What it does

- **Home** puts unacknowledged handovers and items that need confirmation first.
- **Quick Note** records a typed or simulated voice note in English, Hindi or Telugu. Notes are never translated or reworded.
- **Patient pages** show confirmed facts, a timeline and, for dementia patients, familiar visitors with a photo and an optional voice message.
- **Hand over** moves patients to another nurse. A nurse without access can ask for a handover from the Central Log.
- **Central Log** lists every note and hides the details of patients who are not assigned to the current nurse.
- Notes are sorted by simple keyword rules. Nothing counts as a fact until a nurse confirms it.

There is no backend, login, network access or AI. The microphone records only visitor voice messages, after consent. Note recording is still simulated: there the microphone only moves the waves, and nothing is saved. Data lives in memory and resets when the app restarts.

## Run it

You need [Node.js](https://nodejs.org) and a phone with an Expo Go version that supports SDK 58. The phone and computer must be on the same Wi-Fi.

```sh
git clone https://github.com/Harshitkulkarni8055/aaram.git
cd aaram
npm install
npx expo start
```

Scan the QR code with Expo Go on Android, or with the Camera app on iPhone.

To switch nurse, turn on offline mode or reset the demo data, open **More**.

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
| `src/theme/` | Colours, type, spacing and motion values |

[FRONTEND.md](FRONTEND.md) is the full design and behaviour spec.

## Status

Built with Expo SDK 58, React Native and TypeScript, for iOS and Android only. It has been checked in a browser preview and, in Expo Go, on one Android phone.
