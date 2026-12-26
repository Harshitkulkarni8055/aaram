# Aaram: front-end spec for the React Native app

Working name: **Aaram**. Keep it in one constant (`src/config.ts`) so it can be renamed.
Audience for this file: a coding agent (Claude Code) building the app, and the team checking its work.

## 1. Prompt to paste into the terminal

Put this file in the empty folder where you want the project, open a terminal in that folder, run `claude`, and paste:

```text
Read FRONTEND.md in full before writing any code. It is the source of truth.

Build the Aaram front-end template: a React Native app with Expo SDK 58 and TypeScript, for iOS and Android only.

Hard limits:
- No website, no web target, no dashboard, no PWA.
- No backend, no database, no network calls, no AI features. All data is synthetic and in memory.
- Do not add screens, tabs or features that FRONTEND.md does not describe.
- Use the exact colour tokens, sizes, wording and punctuation in FRONTEND.md. Never hard-code a hex value outside src/theme/tokens.ts.

Work in the order given in section 13. After each stage, run `npx tsc --noEmit` and `npx expo-doctor`, fix what they report, then continue.

When finished, go through the checklist in section 14 item by item. Report each item as pass, fail or not checked. Do not report an item as passed unless you checked it.
```

If the agent drifts from the design, paste this:

```text
Compare what you built with sections 3 to 6 of FRONTEND.md. List every difference in colour, size, spacing, wording and motion, then fix them. Do not change anything that already matches.
```

## 2. What this app is

A nursing handover app for Indian old age homes. A caretaker opens it at the start of a shift, often standing, sometimes gloved, and needs to know what changed and who needs attention.

**The one test for every screen:** can a caretaker who has never seen it understand what is going on in about 10 seconds?

This leads to five rules:

1. **Attention first.** What needs action is above everything else.
2. **One job per screen.** No charts, no tables, no multi-column layouts.
3. **Say it in words.** Every status has an icon and a word. Colour only supports them.
4. **Few taps.** From any tab to a running voice note is three taps: Quick Note, patient, Record voice. From a patient's screen it is two.
5. **Show the source.** Every fact shows who recorded it and when.

### In and out

| Build now | Leave out |
|---|---|
| Working navigation bar with the expanding Quick Note panel | Laptop dashboard, doctor's view, any website |
| All screens in section 8, filled with synthetic data | Backend, accounts, login, real sync |
| Typed notes that save in memory | Real speech recognition (the recording screen is simulated) |
| Acknowledging handovers, confirming or rejecting items | Automatic translation of notes |
| Visitor records for dementia patients | Face recognition of any kind |
| Offline switch that only changes labels | Care tasks, AI assistant, billing |

### Decisions where the sources disagreed

The Notion page, the original prompt and the reference pictures differ in places. These are settled. Do not reopen them.

| Topic | Sources | Decision |
|---|---|---|
| Platform | The prompt says a Vite web app and PWA | React Native only |
| Quick Note position | Notion: 4th. Prompt: centre. Picture: separate circle on the right | Follow the picture. The other four keep Notion's order |
| Translation | Notion: translate or normalise. Prompt: never | Never. Store and show the original words |
| Care tasks | Notion: if part of the MVP. Prompt: do not build | Left out |
| AI assistant | Notion: "?". Prompt: do not build | Left out |
| Storage | Prompt: Dexie database | In-memory store, because there is no backend in this template |
| Bar labels | The picture shows icons only | Icons only while closed. The + button opens the bar and shows the names |

## 3. Look and feel

**Keywords:** warm, calm, clear, tactile, soft white cards, sunrise orange, slate buttons, floating dark tab bar, fluid spring motion, generous spacing, large readable type, one-handed.

**Avoid:** dashboard, admin panel, glassmorphism, neon, purple gradients, dense tables, tiny grey text, hamburger menu, decorative illustrations, emoji in the interface, more than one orange block per screen.

**What to take from the references**

- **App board:** an orange gradient header fading into an off-white page, white rounded cards with soft shadows, slate primary buttons, pill-shaped filters, a single orange accent.
- **Tab bar pictures:** a floating near-black pill with a separate round button. The pill grows upward into a panel of rounded tiles while the plus turns into a cross.

Do not copy the reference's emoji, calorie rings, thin light numerals or very small captions. They suit a fitness app, not a care shift.

### 3.1 Colour tokens

The orange, slate and near-black start from pixels sampled in the reference pictures. They were then adjusted so that text is readable.

| Token | Hex | Use for |
|---|---|---|
| `bg` | `#FAF8F7` | Screen background |
| `surface` | `#FFFFFF` | Cards, sheets, inputs |
| `border` | `#E8E4E1` | Card outlines and dividers |
| `ink` | `#1F2430` | Main text, and icons on bright orange |
| `muted` | `#5B6475` | Secondary text. Nothing lighter may carry text |
| `brand50` | `#FFF1E8` | Selected row, soft highlight |
| `brand300` | `#FF9A4E` | Gradient tail only |
| `brand500` | `#FF6B1A` | Quick Note button, active marks, selected outline |
| `brand600` | `#E8540C` | Pressed state of `brand500` |
| `brand700` | `#C2410C` | Orange text and links, hero behind white text |
| `brand800` | `#B93A0A` | Top of the hero |
| `slate600` | `#4A5670` | Primary buttons, selected filter |
| `slate700` | `#3B455B` | Pressed state of `slate600` |
| `navBg` | `#17181C` | Tab bar and Quick Note panel |
| `navTile` | `#2A2C33` | Tiles and the active item inside the bar |
| `navText` | `#A9AFBC` | Inactive labels in the bar |
| `navActive` | `#FFFFFF` | Active label and icon in the bar |

**Status pairs.** Always put the text colour on its own background, with the icon and the word.

| Meaning | Text | Background | Lucide icon | Word shown |
|---|---|---|---|---|
| Confirmed, accepted, synced | `confirmed` `#0F7A5A` | `confirmedBg` `#E3F6EF` | `CircleCheck` | Confirmed |
| Waiting for a nurse | `pending` `#8A5300` | `pendingBg` `#FFF4D6` | `Clock` | Needs confirmation |
| Allergy, unacknowledged handover | `critical` `#B42318` | `criticalBg` `#FDECEA` | `TriangleAlert` | Allergy, or Handover not acknowledged |
| Neutral information | `info` `#1D5FA8` | `infoBg` `#E8F1FB` | `Info` | Depends on context |
| Care need | `care` `#6B3FA0` | `careBg` `#F2EBFA` | `HeartHandshake` | Care need |

**Measured contrast**

| Pair | Ratio | Rule |
|---|---|---|
| `ink` on `bg` | 14.66 | Any text |
| `muted` on `bg` | 5.63 | Any text |
| White on `slate600` | 7.35 | Any text |
| White on `brand800` / `brand700` | 5.72 / 5.18 | Any text |
| `ink` on `brand500` | 5.45 | Icon and text on bright orange |
| `navText` on `navBg` | 8.06 | Any text |
| White on `brand600` | 3.68 | Not for text |
| **White on `brand500`** | **2.85** | **Never. This is the most likely mistake** |

### 3.2 Hero gradient

Home only. Use `expo-linear-gradient`, top to bottom:

```ts
colors: [color.brand800, color.brand700, color.brand500, color.brand300, color.bg]
locations: [0, 0.55, 0.75, 0.88, 1]
```

White text sits only in the top 55 per cent. To guarantee this at any font size, measure the text block with `onLayout` and set the hero height to `Math.max(220, (textBottom + 16) / 0.55)`. The first white card overlaps the bright part, so no text touches it.

### 3.3 Type

Use Barlow for English. It has no Hindi or Telugu letters, so those use Noto Sans Devanagari and Noto Sans Telugu. Load `@expo-google-fonts/barlow`, `noto-sans-devanagari` and `noto-sans-telugu`. Load Barlow at 400, 500, 600 and 700, and the other two at 400 and 600. Hold the splash screen until they load.

| Style | Size / line | Weight | Use for |
|---|---|---|---|
| `display` | 32 / 40 | 700 | Recording timer |
| `title` | 24 / 32 | 700 | Screen title |
| `heading` | 18 / 26 | 600 | Section and card titles |
| `body` | 16 / 24 | 400 | Everything people read |
| `bodyStrong` | 16 / 24 | 600 | Names, buttons |
| `caption` | 13 / 18 | 500 | Time, author, tab labels |

Rules:

- Nothing is smaller than 13. Care information is never smaller than 16.
- Allow system font scaling. Cap it only inside the tab bar and its panel, as section 5 says. Let everything else grow and wrap.
- Never cut off an allergy, a medication or a patient's name with an ellipsis.
- With custom fonts on Android, set the weight through the font family name (`Barlow_600SemiBold`), not `fontWeight`.

### 3.4 Space, shape and depth

- **Spacing:** 4, 8, 12, 16, 20, 24, 32. Screen side padding is 16. The gap between cards is 12 and between sections 24.
- **Radius:** `sm` 12 for inputs, `md` 16 for tiles, `lg` 24 for cards and sheets, `pill` 999 for chips and the bar.
- **Tap size:** at least 48 × 48, with at least 8 between targets. Primary buttons are 56 high.
- **Card:** `surface`, radius 24, padding 16, 1 px `border`, and `boxShadow: shadow.card`.
- **Icons:** `lucide-react-native`, 24 px, stroke 2. Use one icon set only.

### 3.5 `src/theme/tokens.ts`

```ts
export const color = {
  bg: '#FAF8F7', surface: '#FFFFFF', border: '#E8E4E1',
  ink: '#1F2430', muted: '#5B6475',
  brand50: '#FFF1E8', brand300: '#FF9A4E', brand500: '#FF6B1A',
  brand600: '#E8540C', brand700: '#C2410C', brand800: '#B93A0A',
  slate600: '#4A5670', slate700: '#3B455B', onDark: '#FFFFFF',
  confirmed: '#0F7A5A', confirmedBg: '#E3F6EF',
  pending: '#8A5300', pendingBg: '#FFF4D6',
  critical: '#B42318', criticalBg: '#FDECEA',
  info: '#1D5FA8', infoBg: '#E8F1FB',
  care: '#6B3FA0', careBg: '#F2EBFA',
  navBg: '#17181C', navTile: '#2A2C33', navText: '#A9AFBC', navActive: '#FFFFFF',
} as const;

export const shadow = {
  card: '0 4px 16px rgba(31,36,48,0.06)',
  nav: '0 8px 24px rgba(31,36,48,0.24)',
} as const; // use with the boxShadow style

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radius = { sm: 12, md: 16, lg: 24, pill: 999 } as const;
export const tap = { min: 48, primary: 56 } as const;

export const type = {
  display: { fontFamily: 'Barlow_700Bold', fontSize: 32, lineHeight: 40 },
  title: { fontFamily: 'Barlow_700Bold', fontSize: 24, lineHeight: 32 },
  heading: { fontFamily: 'Barlow_600SemiBold', fontSize: 18, lineHeight: 26 },
  body: { fontFamily: 'Barlow_400Regular', fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: 'Barlow_600SemiBold', fontSize: 16, lineHeight: 24 },
  caption: { fontFamily: 'Barlow_500Medium', fontSize: 13, lineHeight: 18 },
} as const;
```

The template is light mode only. The bar stays dark on every screen.

### 3.6 Changes on the `feature/ui-refresh` branch

These replace any older text in this file that disagrees.

- **Curved header:** every screen except Home passes a `BrandHeader`, or a `ScreenHeader` (back or close, title, patient), to `Screen header`. It is pinned, an orange gradient (`brand` to `brandSoft`), with gently curved bottom corners of `radius.curve` (20), a soft shadow (`shadow.header`) and `onBrand` (black) text. Content starts at `underHeader` and scrolls behind the curve. It replaces the orange hero in 3.2 and 8.1. The safety banner is its first line. Its other text stops growing at 1.3 times, because a pinned header must not fill the screen.
- **Header contents:** plain, with no chips or pills. More has the nurse's name. Central Log has Hand over and the search field; its filters scroll with the list. The patient page has back, the name, age, photo and the tabs, with a black line under the open tab.
- **Home:** `Screen hero` pins only the safety banner; the orange top scrolls. It has a greeting for the time of day, one line naming the first task, one very large number (`hero`, 120) and "patients need you" (`lead`). With nothing waiting it says "All caught up". There is no profile button; Profile opens from More. Then the ticket, other waiting items as white rows, My patients (pale orange when something is waiting) and recent notes. This replaces 8.1.
- **Header art:** `HeaderArt` draws the orange gradient and the rings of the logo behind every curved header. Home follows `partOfDay`, and so does its greeting: a sun from 6 am, a sun sinking into clouds from 12 pm, and a moon from 6 pm to 6 am. It is decoration only, hidden from screen readers.
- **People:** `Avatar` gives each person one of four tints (`avatarTints`), always the same one. `ProgressAvatar` adds a ring on a white disc: black for confirmed facts, orange for what is still to do. The `n to do` words always stay next to it.
- **Ticket:** a handover is a ticket passed from one nurse to the next. The head says what it is, the dashed tear and two notches divide it, and the stub holds the action. Home has one white ticket for the first waiting item, overlapping the curve. "What changed since last shift" on the patient Timeline is a `HeadedCard`, a plain rounded block with no tear or notches: a peach head until acknowledged, then a paler one. Hand over shows the ticket about to be passed, with what changes on its stub, and scrolls to it.
- **Forms:** use `Screen form`, which keeps content above the keyboard. Do not add another `KeyboardAvoidingView` inside a screen: it would measure from the wrong place and the keyboard would cover the button.
- **Patient facts:** `FactBlock` on My Patients and Overview. Avoid is a solid black block; Likes and Care needs are white. A block is left out when it has no facts. With more than two, Avoid and Likes show the newest two and `Show all n`; pressing the block (its title on Overview) unfolds the rest. On Overview each fact opens its source. My Patients has no card around a patient. The room row is only on Overview; a saved room also shows in the header.
- **Notes as a timeline:** Home, Central Log, Profile and the patient Timeline show notes on a `Rail` (a face or a dot, then a line). Beside a face the note sits in a white bubble. An orange dot means something waits for a nurse; the words are still on the entry or on the patient page. "On this device" shows only for notes that are not synced yet.
- **Type and cards:** titles use Barlow ExtraBold: `display` 34, `title` 26, `section` 22. White cards have a soft warm shadow (`shadow.card`) and tickets a deeper one (`shadow.ticket`). Only an allergy card (red) has one. Input outlines use `field`.
- **My patients on Home:** one or two patients fill the row. Three or more scroll, with part of the next card showing.
- **Bar:** 64 high, icons only. The + grows it upward: patients, then Record voice, Type note and Hand over, then the same tabs with their names. Tiles are never disabled; with no patient chosen, the next screen asks who it is for.
- **Rooms:** `patient.room` is empty until a nurse writes it on the patient page. No codes are invented.
- **Handing over:** `/handover` moves patients to another nurse with an optional message. The old nurse can then only read the record, and can undo until it is acknowledged. A patient whose last handover is unread cannot be handed over again. A nurse can open any patient from the Central Log and ask for a handover, and the assigned nurse sees it on Home.
- **Rejecting a handover:** a small `Reject handover` line under Acknowledge, then a sheet to confirm. The patient goes back to the sender as a new handover marked `returned`, which the sender must acknowledge and cannot reject. So a patient always has a nurse.
- **Central Log:** notes and activity (confirming, handing over, rejecting, visitors, rooms) in one timeline. Notes sit in bubbles; activity is a plain line with an icon. Flags decided together are one line. This replaces the hidden entries in section 8.
- **Signing in:** `/sign-in` and `/sign-up` both ask for the organization name and ID, which must match, and a preferred language. `Stack.Protected` in the root layout guards every other screen: add each new screen to its lists. The token has the shape of a JWT but no signature, and accounts live in memory, until there is a backend (`src/store/useSession.ts`).
- **Languages:** a note in another language offers `Show in {preferred language}`. `src/lib/translate.ts` is a placeholder that returns nothing, and the screen says so. The visitor sentence uses fixed Hindi and Telugu wording from `src/lib/prompt.ts`, starts in the patient's language, and stays in English for words the nurse typed.
- **Visitors:** a face photo of at least 300 px is required. The purpose is checked for empty answers such as "idk", and the form previews the exact sentence the patient will hear. A voice message of up to 30 seconds is optional, recorded with `expo-audio` after consent. Visitors can be edited.
- **Colour:** this replaces the palette in 3.1. Orange is the largest: a light orange page `bg`, strong orange headers, the + button, badges and anything waiting for a nurse. White is for cards, tickets and note bubbles. Black `primary` is for text, main buttons, selected states, Avoid and the bar. Text on orange is always `onBrand` (black), never white. Red is outside the palette: allergies, unacknowledged handovers, errors, resetting data and the recording dot, and never on orange. The heart icon is `like` `#FB542B` and the block icon is `avoid` `#6D6C6C` on every screen, from `categoryLook`. The icon and word always come with the colour.
- **Measured contrast:** `ink` on `bg` 14.91, `muted` on `bg` 6.46, `onBrand` on `brand` 7.02, `muted` on a disabled button 5.79, `pending` on `pendingBg` 6.63, `navText` on `navTile` 6.92, `critical` on `bg` 5.35, avatars 7.64 or more.
- **Motion:** everything eases out with no bounce. Screens slide in from the side (`ios_from_right`), and screens closed with an X rise from the bottom (`fade_from_bottom`). The main tabs are built at the start and stay attached, so none flashes. Changing a main tab or a patient tab is instant, with no fade or slide. Home content arrives in three short steps, and the rest slides up when an item is done. Times are in `motion`. All of it follows the phone's reduce-motion setting.
- **Icons:** import from `@/components/icons`, never from `lucide-react-native`, which loads over 2,000 files at startup.
- **Save visitor** sits in the shared `FormFooter` and is hidden while the keyboard is open, so it never covers a field. The form is grouped into three cards.
- **Audit entries** store the patient, not a bed code.

## 4. Safety rules the interface must keep

1. Nothing medical counts as a fact until a nurse confirms it. Pending items never appear among confirmed ones.
2. Every fact shows its author and time, and opens its original note.
3. The original note always stays on screen, word for word. A translation may only appear below it, never instead of it.
4. Medication reads "As recorded by [author] on [date]", followed by "Check the prescription or chart for dosing."
5. No automatic identification of people from photos.
6. A visitor cannot be saved, photographed or recorded without consent.
7. Everyone in a care home can read its Central Log and patient records, always with the confidentiality message. Only the assigned nurse can change a record. Nothing from another home is ever shown.
8. This banner is visible on every tab: "Prototype — synthetic data only. Not for clinical use."
9. Every create, edit, confirm, reject, acknowledge and delete adds an audit entry.

## 5. Navigation bar

Build one component, `src/components/nav/FloatingNav.tsx`. It is a floating dark pill with 4 labelled tabs, plus a separate round **Quick Note** button on its right. Tapping the button makes the pill **grow upward into the Quick Note panel** while the plus turns into a ×. The pill itself changes shape. Do not open a separate bottom sheet, modal or new screen for this panel. Other sheets, dialogs and the nurse prompt do use React Native `Modal`, so they appear above the bar.

```
CLOSED                                   OPEN
                                         ┌───────────────────────────┐
                                         │ New note for…             │
                                         │  (◉)     (○)              │
                                         │ Kamala  Raghunath         │
                                         │ W1-02   W1-04             │
                                         │ ┌──────────┐ ┌──────────┐ │
┌───────────────────────────┐  ╭─────╮   │ │ 🎙 Record │ │ ⌨ Type   │ │  ╭─────╮
│ ⌂     👥     📋      ···  │  │  +  │   │ │   voice  │ │   note   │ │  │  ×  │
│ Home  My     Central More │  ╰─────╯   │ └──────────┘ └──────────┘ │  ╰─────╯
│       Patients Log        │            └───────────────────────────┘
└───────────────────────────┘
```

The emoji above are diagram shorthand only. Use Lucide icons in the app.

### 5.1 Items

| Order | Label (exact text) | Lucide icon | Goes to | Accessibility label |
|---|---|---|---|---|
| 1 | `Home` | `House` | `/` | "Home" |
| 2 | `My Patients` | `UsersRound` | `/patients` | "My Patients" |
| 3 | `Central Log` | `ClipboardList` | `/log` | "Central Log" |
| 4 | `More` | `Ellipsis` | `/more` | "More" |
| Detached | none (icon only) | `Plus` | opens the panel | closed: "Quick Note", open: "Close Quick Note" |

- Quick Note is the **only** way to capture a note. Do not add another note button on any screen.
- "Add visitor" is not in this panel. It lives in patient > People.

### 5.2 Where the bar appears

| Route | Bar | Highlighted tab |
|---|---|---|
| `(tabs)/index`, `patients`, `log`, `more` | Visible | The current tab |
| `patient/[id]` | Visible, so a note can start with that patient chosen | My Patients |
| `note/*`, `visitor/new`, `audit`, `profile` | Hidden | None |

In `app/_layout.tsx`, make `<GestureHandlerRootView style={{ flex: 1 }}>` the outermost element. Put another one inside any `Modal` that uses gestures. Render `<FloatingNav />` once, as a sibling **after** `<Stack>`. Import `Tabs` from `expo-router/js-tabs` (the export from `expo-router` is deprecated in SDK 58) and set `tabBar={() => null}` in `app/(tabs)/_layout.tsx` so the default bar never appears. Do not present `patient/[id]` as a native modal, because a modal would cover the bar.

### 5.3 Closed geometry (dp)

| Property | Value |
|---|---|
| Side margin | 12 (8 when window width is below 360) |
| Gap between pill and circle | 8 |
| Bottom offset | `Math.max(insets.bottom, 12)` |
| Pill height / radius | 76 / 38 |
| Pill width | `windowWidth - 2 * margin - 8 - 64` |
| Pill padding | 4 horizontal, 6 vertical |
| Tab item | equal flex, 64 high, content top-aligned with 6 top padding |
| Tab icon | 22, stroke 2 |
| Icon to label gap | 2 |
| Label | Barlow SemiBold 13 / line height 16, centred, up to 2 lines |
| Quick Note circle | 64 × 64, radius 999, bottom edge 6 above the pill's bottom edge |
| Plus icon | 28, stroke 2.5 |
| Pill | `navBg` fill, 1px `navTile` border |
| Shadow (pill and circle) | `boxShadow: shadow.nav` |

**Label fit at 360dp:** the pill is 360 − 24 − 8 − 64 = 264 wide, so each item gets (264 − 8) / 4 = **64dp**. "My Patients" on one line needs about 80dp and does not fit. Break the two long labels explicitly:

- `My\nPatients` (longest word is about 51dp)
- `Central\nLog`

Keep all four icons on the same horizontal line, even though Home and More have one-line labels. Never truncate, shrink below 13, or hide a label. Set `maxFontSizeMultiplier={1.15}` on tab labels only; at that size the longest word is about 59dp and still fits.

Export `useNavInset()`, which returns `76 + Math.max(insets.bottom, 12) + 24`. Every scrolling screen that shows the bar uses it as `contentContainerStyle.paddingBottom`.

### 5.4 Closed states

| State | Icon and label | Background |
|---|---|---|
| Inactive | `navText` | none |
| Active | `navActive` | `navTile` capsule filling the item, radius 32 |
| Pressed | unchanged | `navTile` at 60% opacity |
| Circle, default | `ink` plus | `brand500` |
| Circle, pressed | `ink` plus | `brand600`, scale 0.96 |

- Home badge: when "Needs attention" has items, show a count at the icon's top right. Minimum 18 × 18, `brand500` fill, `ink` text, 13 Bold; show `9+` above 9. Set the tab's accessibility label to "Home, 3 need attention".
- Tapping the active tab again scrolls that screen to the top. The hidden default bar sends no event for this, so keep a small `useTabReselect` store (`tab`, `count`) that `TabItem` updates and each tab screen watches. On `patient/[id]`, tapping My Patients goes to the list instead.

### 5.5 Open panel geometry (dp)

The panel is the same view as the pill. Its left, right and bottom edges stay fixed; only its height and corner radius change.

| Property | Value |
|---|---|
| Width | same as the pill (264 on a 360dp phone) |
| Height | `280 + Math.round(106 * (Math.min(fontScale, 1.3) - 1))` |
| Radius / padding | 24 / 16 |
| Heading | Barlow Bold 18 / 24, `navActive` |
| Heading to patients | 12 |
| Patient choice | 80 wide, 8 gap, 98 high |
| Avatar | 56 circle with initials, 4 below it |
| Name / bed | SemiBold 14 / 20 `navActive`, one line / Regular 13 / 18 `navText` |
| Patients to tiles | 16 |
| Tiles | 2 equal columns, 12 gap, 96 high, radius 16, `navTile` fill |
| Tile content | icon 28 above a SemiBold 16 / 22 label, centred, up to 2 lines |

Set `maxFontSizeMultiplier={1.3}` on all panel text. Bleed the patient row to the panel edges so that a third avatar is visibly cut off, which shows that it scrolls.

### 5.6 Panel behaviour

1. **Heading:** `New note for…` until a patient is chosen, then `New note for {first name}`.
2. **Patients:** list only the logged-in nurse's assigned patients. This is a radio group: exactly one can be chosen.
3. **Preselection:** when opened from `patient/[id]`, that patient is already chosen and scrolled into view, if they are assigned to the current nurse. From any other screen nothing is chosen, even if the nurse has only one patient.
4. **Chosen avatar:** 3px `brand500` ring with a 2px `navBg` gap, plus an 18 × 18 `brand500` tick badge holding an `ink` `Check` icon. Never signal the choice by colour alone.
5. **Tiles before a choice:** disabled, with `navText` icon and label and no fill (1px `navTile` border).
6. **Tiles after a choice:** `navTile` fill, `navActive` label, `brand500` icon.
   - `Record voice` (`Mic`) goes to `/note/record?patientId={id}`
   - `Type note` (`Keyboard`) goes to `/note/type?patientId={id}`
   - Both continue to `/note/review`.
7. **Tile tap:** close the panel, then push the route in the same handler. Do not wait for the animation.
8. **Close by:** the ×, a tap on the scrim, Android back, or a route change. Closing clears the chosen patient.
9. **No assigned patients:** replace the avatars and tiles with `No patients are assigned to you yet.` in 16 `navText`.

**Scrim:** full screen, behind the panel and circle, above the page. `ink` at 48% opacity when open. It blocks touches to the page.

**Keyboard:** the panel has no text field. When the keyboard opens on a screen with the bar (Central Log search), hide the bar; show it again when the keyboard closes. The bar must never ride up on top of the keyboard.

### 5.7 Accessibility

| Element | Props |
|---|---|
| Tab row | `accessibilityRole="tablist"` |
| Tab | `accessibilityRole="tab"`, `accessibilityState={{ selected }}` |
| Circle | `accessibilityRole="button"`, `accessibilityState={{ expanded: open }}`, hint "Record or type a note" |
| Patient row | `accessibilityRole="radiogroup"`, label "Choose a patient" |
| Patient choice | `accessibilityRole="radio"`, `accessibilityState={{ checked }}`, label "Kamala Iyer, ward 1, bed 2" |
| Tile | `accessibilityRole="button"`, `accessibilityState={{ disabled }}`, hint when disabled "Choose a patient first" |
| Overlay | `accessibilityViewIsModal={open}` |
| Scrim | hidden from screen readers; the × is the labelled way out |

- While open, set `importantForAccessibility="no-hide-descendants"` on the wrapper around `<Stack>`.
- Hide whichever content is faded out (tabs or panel) from screen readers and touches.
- On open, move screen reader focus to the heading. On close, return it to the circle.
- Every touch target is at least 48 × 48.

## 6. Motion and haptics

Motion explains what changed. Nothing loops except the recording dot, and nothing delays a tap.

### 6.1 Values

Put these in `src/theme/motion.ts`. Do not write animation numbers anywhere else.

```ts
export const motion = {
  panelOpen:  { duration: 420, dampingRatio: 0.82 },  // withSpring, slight overshoot
  panelClose: { duration: 300, dampingRatio: 1 },     // withSpring, no overshoot
  press:      { duration: 120 },                      // withTiming
  fade:       { duration: 180 },                      // withTiming
  navHide:    { duration: 200 },                      // withTiming
  recordDot:  { duration: 1200 },                     // looping withTiming
  waveform:   { duration: 100 },                      // withTiming, one step per sound reading
  pressScale: { button: 0.98, circle: 0.96 },
} as const;
```

### 6.2 Motion list

| Moment | Motion |
|---|---|
| Panel opens | Height 76 → panel height, radius 38 → 24, plus rotates 0 → 45°, scrim fades in |
| Content swap | Tabs fade out over the first 35% of progress; panel content fades in from 40% to 85% and rises 12dp |
| Panel closes | The same in reverse with `panelClose` |
| Button or card press | Scale to 0.98 (circle 0.96) |
| Active tab changes | `navTile` capsule appears at once; no fade or slide |
| Pushed screens | Native stack default |
| Keyboard opens | Bar moves down by its height plus bottom offset and fades |
| Recording | Red dot opacity 1 → 0.35 → 1 every 1200ms |

### 6.3 Morph sketch

Use this structure. One shared value, `progress`, drives every part. `TabRow` and `QuickNotePanel` are separate components.

```tsx
export function FloatingNav() {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const { open, setOpen } = useQuickNote();
  const progress = useSharedValue(0);

  const margin = width < 360 ? 8 : 12;
  const pillWidth = width - margin * 2 - 8 - 64;
  const panelHeight = 280 + Math.round(106 * (Math.min(fontScale, 1.3) - 1));

  useEffect(() => {
    progress.set(withSpring(open ? 1 : 0, open ? motion.panelOpen : motion.panelClose));
  }, [open, progress]);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpen(false);
      return true; // handled: do not leave the screen
    });
    return () => sub.remove();
  }, [open, setOpen]);

  const shell = useAnimatedStyle(() => ({
    height: interpolate(progress.get(), [0, 1], [76, panelHeight]),
    borderRadius: interpolate(progress.get(), [0, 1], [38, 24]),
  }));
  const tabs = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.35], [1, 0], Extrapolation.CLAMP),
  }));
  const panel = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0.4, 0.85], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(progress.get(), [0, 1], [12, 0], Extrapolation.CLAMP) }],
  }));
  const plus = useAnimatedStyle(() => ({
    transform: [{ rotate: `${interpolate(progress.get(), [0, 1], [0, 45])}deg` }],
  }));
  const scrim = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 1], [0, 0.48], Extrapolation.CLAMP),
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" accessibilityViewIsModal={open}>
      <Animated.View style={[styles.scrim, scrim]} pointerEvents={open ? 'auto' : 'none'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} accessible={false} />
      </Animated.View>

      <View
        pointerEvents="box-none"
        style={[styles.dock, { left: margin, right: margin, bottom: Math.max(insets.bottom, 12) }]}
      >
        <Animated.View style={[styles.shell, { width: pillWidth }, shell]}>
          <Animated.View
            style={[styles.tabs, tabs]}
            pointerEvents={open ? 'none' : 'auto'}
            accessibilityElementsHidden={open}
            importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}
          >
            <TabRow />
          </Animated.View>
          <Animated.View
            style={[styles.panel, { height: panelHeight }, panel]}
            pointerEvents={open ? 'auto' : 'none'}
            accessibilityElementsHidden={!open}
            importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
          >
            <QuickNotePanel />
          </Animated.View>
        </Animated.View>
        <QuickNoteButton iconStyle={plus} />
      </View>
    </View>
  );
}
```

Required styles:

- `scrim`: `absoluteFill` with `ink` background.
- `dock`: `position: 'absolute'`, `flexDirection: 'row'`, `alignItems: 'flex-end'`, `gap: 8`.
- `shell`: `navBg`, `overflow: 'hidden'`. Put the shadow on a wrapper if it gets clipped.
- `tabs`: absolute, pinned to `left/right/bottom: 0`, height 76.
- `panel`: absolute, pinned to `left/right/bottom: 0`, so the growing pill reveals it.
- `QuickNoteButton`: `marginBottom: 6`.

Tab navigation from a pushed patient screen must first return to the tabs:

```ts
if (router.canDismiss()) router.dismissAll();
router.navigate(href);
```

### 6.4 Reduced motion

Keep Reanimated's default `ReduceMotion.System`. With the phone's reduced motion setting on, springs and timings jump straight to their end value, so the panel opens and closes instantly. Also use `useReducedMotion()` to turn off press scaling and show the recording dot at a steady full opacity. Nothing may depend on an animation-finished callback.

### 6.5 Haptics

Wrap `expo-haptics` in `src/lib/haptics.ts`. Swallow errors, and never use a vibration as the only feedback.

| Moment | Call |
|---|---|
| Open Quick Note | `impactAsync(ImpactFeedbackStyle.Light)` |
| Change tab, choose a patient, confirm or reject an item | `selectionAsync()` |
| Start or stop recording | `impactAsync(ImpactFeedbackStyle.Medium)` |
| Note saved, handover acknowledged | `notificationAsync(NotificationFeedbackType.Success)` |

## 7. Stack, folders and app config

### 7.1 What this is

- A native iOS and Android app built with React Native, Expo and TypeScript.
- **Not a website.** No web target, no PWA, no dashboard, no responsive desktop layout.
- **No backend.** No API calls, database, login, environment variables or analytics. The app reads `src/data/mock.ts` into an in-memory Zustand store, and all changes reset when it restarts.
- It must run in **Expo Go**, so do not add custom native modules. Voice recording is a simulated screen: a timer, a waveform and a sample transcript. The microphone only moves the waveform. Nothing is recorded or saved.

### 7.2 Versions

Expo SDK 58 sets these versions. Install them with `npx expo install`. Do **not** use `npm install <name>@latest` for them: npm's latest Reanimated and Gesture Handler are newer than SDK 58 supports.

| Package | Version | Package | Version |
|---|---|---|---|
| `expo` | ~58.1.5 | `react-native-screens` | ~4.31.0 |
| `react` | 19.3.0 | `react-native-svg` | 15.16.0 |
| `react-native` | 0.88.2 | `expo-font` | ~58.0.12 |
| `expo-router` | ~58.1.2 | `expo-haptics` | ~58.0.8 |
| `react-native-reanimated` | 4.7.1 | `expo-image` | ~58.0.19 |
| `react-native-worklets` | 0.13.3 | `expo-image-picker` | ~58.0.10 |
| `react-native-gesture-handler` | ~3.3.0 | `expo-linear-gradient` | ~58.0.4 |
| `react-native-safe-area-context` | ~5.11.1 | `expo-keep-awake` | ~58.0.4 |
| `typescript` | ~6.0.3 | | |

Not managed by Expo: `zustand` 5.1.1, `lucide-react-native` 1.96.0, `@expo-google-fonts/barlow` 0.4.1, and `@expo-google-fonts/noto-sans-devanagari` and `noto-sans-telugu` at 0.4.2.

`react-dom` 19.3.0 is pinned only so that npm can resolve Expo Router's dependencies. Without it, later installs fail with `ERESOLVE`. It must match the `react` version. The app never imports it.

Do not add `react-native-web`, Tailwind or NativeWind, a UI kit, or a bottom-sheet library. Style with `StyleSheet.create` and the theme tokens.

### 7.3 Setup (PowerShell)

```powershell
npx create-expo-app@latest aaram --template blank-typescript@sdk-58
```
```powershell
Set-Location aaram
```
```powershell
npm install react-dom@19.3.0
```
```powershell
npx expo install expo-router react-native-reanimated react-native-worklets react-native-gesture-handler react-native-safe-area-context react-native-screens react-native-svg expo-linking expo-constants expo-status-bar expo-font expo-splash-screen expo-haptics expo-image expo-image-picker expo-linear-gradient expo-keep-awake
```
```powershell
npm install zustand@5.1.1 lucide-react-native@1.96.0 "@expo-google-fonts/barlow@0.4.1" "@expo-google-fonts/noto-sans-devanagari@0.4.2" "@expo-google-fonts/noto-sans-telugu@0.4.2"
```
```powershell
npm install --save-dev vitest
```

Then:

1. In `package.json`, set `"main": "expo-router/entry"` remove the `web` script, and add `"test": "vitest run src/lib"`. Vitest covers only the pure functions in `src/lib`.
2. Delete the template's `App.tsx` and `index.ts`; Expo Router replaces them.
3. Do not add a Reanimated or Worklets Babel plugin. `babel-preset-expo` already handles it.
4. In `tsconfig.json`, keep `"extends": "expo/tsconfig.base"` and `"strict": true`, and add the path `"@/*": ["./src/*"]`.

### 7.4 Run, check and demo

Run on a phone by scanning the QR code with Expo Go:

```powershell
npx expo start
```

Check before finishing:

```powershell
npx expo-doctor
```
```powershell
npx tsc --noEmit
```

`npx expo start` runs Metro, a development tool that sends code to the phone. It is not a website, and the finished app does not need it. For a demo with no laptop attached, build an installable APK (this needs a free Expo account, and the user signs in themselves):

```powershell
npx eas-cli@latest build --platform android --profile preview
```

`eas.json`:

```json
{
  "build": {
    "preview": { "distribution": "internal", "android": { "buildType": "apk" } }
  }
}
```

### 7.5 `app.json`

```json
{
  "expo": {
    "name": "Aaram",
    "slug": "aaram",
    "scheme": "aaram",
    "version": "0.1.0",
    "platforms": ["ios", "android"],
    "orientation": "portrait",
    "userInterfaceStyle": "light",
    "icon": "./assets/icon.png",
    "ios": { "bundleIdentifier": "com.example.aaram", "supportsTablet": false },
    "android": { "package": "com.example.aaram", "predictiveBackGestureEnabled": false },
    "plugins": [
      "expo-router",
      "expo-font",
      ["expo-splash-screen", { "backgroundColor": "#FF7A00", "image": "./assets/splash-icon.png", "imageWidth": 160 }],
      ["expo-image-picker", {
        "cameraPermission": "Aaram uses the camera to add a visitor's photo, with their consent.",
        "photosPermission": "Aaram uses your photos to add a visitor's photo, with their consent.",
        "microphonePermission": false
      }]
    ],
    "experiments": { "typedRoutes": true }
  }
}
```

If the template names its image files differently, point `icon` and `image` at the files that exist. `predictiveBackGestureEnabled` stays `false` so Android back reliably closes the panel. The in-app name comes from `APP_NAME` in `src/config.ts`; keep `app.json` in step with it.

### 7.6 Folder tree

```
aaram/
├── app/                          routes only: each file composes components
│   ├── _layout.tsx               fonts, splash, SafeAreaProvider, Stack, FloatingNav
│   ├── (tabs)/
│   │   ├── _layout.tsx           Tabs with tabBar={() => null}
│   │   ├── index.tsx             Home
│   │   ├── patients.tsx          My Patients
│   │   ├── log.tsx               Central Log
│   │   └── more.tsx              More
│   ├── patient/[id].tsx          Overview, Timeline, People
│   ├── note/
│   │   ├── record.tsx            simulated voice recording
│   │   ├── type.tsx              typed note
│   │   └── review.tsx            check the original text and proposals, then save
│   ├── visitor/new.tsx           Add visitor
│   ├── audit.tsx                 Audit log
│   └── profile.tsx               Nurse profile
├── src/
│   ├── config.ts                 APP_NAME
│   ├── constants/copy.ts         all interface text
│   ├── theme/
│   │   ├── tokens.ts             color, space, radius, tap, type
│   │   ├── motion.ts             animation values
│   │   └── index.ts
│   ├── components/
│   │   ├── nav/                  FloatingNav, TabRow, TabItem, QuickNoteButton,
│   │   │                         QuickNotePanel, PatientChoice, NoteTile, useNavInset
│   │   ├── ui/                   shared building blocks
│   │   ├── patient/              patient cards, flags, timeline entries
│   │   ├── note/                 recorder, proposal rows
│   │   └── visitor/              visitor card, nurse prompt card
│   ├── data/
│   │   ├── types.ts              Nurse, Patient, Note, Handover, Visitor, AuditEntry
│   │   ├── mock.ts               synthetic seed data
│   │   └── sampleTranscripts.ts  simulated voice results
│   ├── store/
│   │   ├── useAppStore.ts        in-memory data and actions
│   │   └── useQuickNote.ts       open, patientId
│   └── lib/                      parseNote.ts, parseNote.test.ts, handover.ts,
│                                 handover.test.ts, facts.ts, format.ts, haptics.ts
├── assets/
├── app.json
├── eas.json
├── package.json
└── tsconfig.json
```

### 7.7 Navigation components

| Component | Props |
|---|---|
| `FloatingNav` | none; reads the route, `useQuickNote` and `useAppStore` |
| `TabRow` | none |
| `TabItem` | `label: string; a11yLabel: string; icon: LucideIcon; active: boolean; badge?: number; onPress: () => void` |
| `QuickNoteButton` | `iconStyle: AnimatedStyle<ViewStyle>`; reads `open` from `useQuickNote` |
| `QuickNotePanel` | none |
| `PatientChoice` | `patient: Patient; selected: boolean; onSelect: (id: string) => void` |
| `NoteTile` | `label: string; icon: LucideIcon; disabled: boolean; onPress: () => void` |

`useQuickNote` holds `open: boolean`, `patientId: string | null`, `setOpen(open: boolean, preselectId?: string)` and `selectPatient(id: string)`. `setOpen(false)` also clears `patientId`.

### 7.8 Navigation checks

- [ ] All four tabs switch, and the correct one is highlighted, including on a patient screen.
- [ ] On a 360dp wide phone, every label is fully visible.
- [ ] The pill grows into the panel in one movement and + becomes ×.
- [ ] Opening from a patient screen preselects that patient; opening elsewhere selects nobody.
- [ ] Both tiles stay disabled until a patient is chosen, then open the right screen with that patient.
- [ ] ×, scrim tap and Android back each close the panel without leaving the screen.
- [ ] The bar clears the iPhone home indicator and Android's 3-button bar, and hides behind the keyboard.
- [ ] The last item on every scrolling screen can scroll clear of the bar.
- [ ] With reduced motion on, the panel opens and closes instantly.

## 8. Screens

Rules that apply to every screen:

- Wireframes are drawn for a 360 dp wide phone. Screen side padding is 16 dp. Gap between cards is 12 dp. Gap between sections is 24 dp.
- Every scrolling screen inside `(tabs)` and the patient screen sets `contentContainerStyle.paddingBottom` from `useNavInset()` (5.3), so the floating nav never covers the last item.
- All data comes from the in-memory store and is ready on first render. Do not build spinners, skeletons or fake delays.
- Allow system font scaling. Text wraps; cards grow. Never fix the height of a card that contains text.
- Names, bed IDs and note text in the wireframes are examples. Read the real values from `src/data/mock.ts`.
- Show note text exactly as recorded, in its original language. Never shorten, translate or reword it. Where space is limited, clamp to 2 lines in compact cards and 3 in the Central Log, and let a tap show the full text. **Never clamp a note that has a medication, allergy or uncategorised item.**
- Times and dates follow 12.3.
- Use a nurse's first name in the hero, cards and lists. Use the full name in ConfirmSheet, SourceSheet, the nurse prompt, Profile and the audit log.
- `{n} to do` counts items that pass `needsConfirmation` (11.3), plus 1 for an unacknowledged handover. A "flag" in this section means such an item. Nothing is stored twice: flags and preferences are derived from proposals.

### 8.1 Home

Route: `app/(tabs)/index.tsx`
Question it answers: **"What changed, and who needs me first?"** The answer must be readable in about 10 seconds without scrolling past the second card.

```
┌──────────────────────────────────┐
│ Prototype — synthetic data only. │  SafetyBanner
│ Not for clinical use.            │
├──────────────────────────────────┤
│▓ Good evening, Asha          (A)▓│  Hero, white text on
│▓ 2 patients · 2 need attention  ▓│  brand800 → brand700
│░░░░░░░░ gradient fades ░░░░░░░░░░│
│ ┌──────────────────────────────┐ │  white card overlaps hero
│ │ Needs attention            2 │ │
│ │ ⚠ Handover to review         │ │
│ │   Kamala Iyer · W1-02      › │ │
│ │ ──────────────────────────── │ │
│ │ ◷ Needs confirmation         │ │
│ │   Raghunath P. · Medication› │ │
│ └──────────────────────────────┘ │
│ My patients              See all │
│ ┌────────────┐ ┌────────────┐    │  horizontal row
│ │(K) Kamala  │ │(R) Raghunath│   │
│ │ W1-02      │ │ W1-04      │    │
│ │ ⚠ 1 to do  │ │ ⚠ 1 to do  │    │
│ └────────────┘ └────────────┘    │
│ Recent activity                  │
│ ┌──────────────────────────────┐ │
│ │ Kamala Iyer · W1-02  6:40 pm │ │
│ │ "Likes the radio on while…"  │ │
│ │ Lakshmi Reddy · English      │ │
│ └──────────────────────────────┘ │
│ ☁ 2 notes saved on this device,  │  SyncLine
│   14 synced.                     │
│ (⌂  ☺  ▤  ⋯)               ( + ) │
└──────────────────────────────────┘
```

Blocks, in this order:

1. **SafetyBanner** (8.6). It scrolls with the content on Home and stays visible at the top of the first view.
2. **Hero.**
   - Line 1, `title`, white: `Good morning, {firstName}` before 12:00, `Good afternoon, {firstName}` before 17:00, otherwise `Good evening, {firstName}`.
   - Line 2, `body`, white: `{n} patients · {m} need attention`. `m` counts patients with at least one item; the card count and the Home badge count items. Use `1 patient` and `1 needs attention` for singular. When m is 0: `{n} patients · All caught up`.
   - Right: a 48 dp avatar button that opens `/profile`.
   - Keep both text lines and the avatar on the brand800 → brand700 part. The lighter fade starts at least 16 dp below the last text line.
3. **Needs attention card.** Surface card, radius `lg`, overlapping the hero by 32 dp.
   - Header: `Needs attention` (`heading`) and a count.
   - Order: unacknowledged handovers first, then pending flags; newest first within each group.
   - Handover row: critical icon tile, `Handover to review` (Home only; elsewhere `Handover not acknowledged`), caption `{patient} · {bed}`. Opens `/patient/{id}?tab=timeline`.
   - Flag row: pending icon tile, `Needs confirmation`, caption `{patient} · {category}`, or `{patient} · Category needed` for a Hindi or Telugu note without one. Opens the ConfirmSheet (8.6) directly over Home.
   - Show at most 4 rows. If there are more, add a 48 dp row `Show all {count}` that expands the card in place.
   - Never show the medication or allergy text itself in this card. An unconfirmed fact must not look like an established one.
4. **My patients.** Horizontal row of 156 dp wide compact cards, assigned patients only. Each has avatar, name, bed, and one status: `{n} to do` (critical) or `Up to date` (confirmed). `See all` switches to the My Patients tab.
5. **Recent activity.** The latest 5 notes across assigned patients as NoteCard, compact variant, text clamped to 2 lines. Tap opens that patient's Timeline.
6. **SyncLine:** `{x} notes saved on this device, {y} synced.` When offline mode is on, put `Offline mode is on.` before it.

Empty states:
- Nothing needs attention: keep the card, show a confirmed check icon, `All caught up` and `No handovers or flags are waiting for you.`
- No recent notes: `No notes yet this shift. Tap + to add the first one.`

Accessibility:
- Avatar: `Open my profile`.
- Attention row: `Handover to review, {patient}, bed {bed}. Opens timeline.`
- Compact patient card: `{patient}, bed {bed}, {n} items to do.`

Leave out: charts, statistics, shift timers, quick-action grids, any second add-note button.

### 8.2 My Patients

Route: `app/(tabs)/patients.tsx`
Question it answers: **"Who am I caring for, and what should I know before I walk in?"**

```
┌──────────────────────────────────┐
│ My Patients                      │  title
│ ┌──────────────────────────────┐ │
│ │ (K)  Kamala Iyer    ⚠ 1 to do│ │
│ │ 56dp Bed W1-02 · Dementia    │ │
│ │ ──────────────────────────── │ │
│ │ ♥ Likes the radio on while   │ │
│ │   eating.                    │ │
│ │ ⊘ Won’t eat if the plate is  │ │
│ │   too full.                  │ │
│ │ ──────────────────────────── │ │
│ │ Updated 6:40 pm by Lakshmi › │ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ (R)  Raghunath Patil  ⚠ 1 …  │ │
│ │ ...                          │ │
│ └──────────────────────────────┘ │
│ (⌂  ☺  ▤  ⋯)               ( + ) │
└──────────────────────────────────┘
```

- Header: `My Patients`, with no count. No search; each nurse has only a few patients.
- Sort: patients with something to do first, then by bed ID.
- **PatientCard:** surface, 1 dp border, radius `lg`, padding 16 dp. The whole card is one button to `/patient/{id}?tab=overview`.
  - Top row: 56 dp avatar, name (`heading`), `Bed {bedId}` (`body`), StatusPill at the right. Drop the pill below the name when it does not fit. Add `· Dementia` to the bed line when `isDementia`.
  - Middle: confirmed preference and avoid items, two of each until unfolded, newest first, original wording. `preference` uses a heart icon, `avoid` a crossed-circle icon. The heart is `like` (red) and the block is `avoid` (grey), centred on the first line of text.
  - Bottom: `Updated {time} by {author}` (`caption`, muted).
- To-do count = pending flags + (1 if the handover is unacknowledged).

Empty states:
- No patients: `No patients assigned to you yet.` / `Switch nurse in More to see another list.`
- No confirmed preferences: `No confirmed preferences yet.`

Accessibility: one label per card, `{name}, bed {bed}, {n} items to do. Updated {time} by {author}.` Hint: `Opens patient details.`

Leave out: age, diagnosis, medication and allergy text on the card, call buttons, swipe actions.

### 8.3 Patient detail

Route: `app/patient/[id].tsx`, with `?tab=overview|timeline|people`. Default is `overview`. If `tab=people` arrives for a patient without dementia, show `overview`.
Question it answers: **"What do I need to know about this person right now?"**

```
┌──────────────────────────────────┐
│ ‹           Kamala Iyer          │  56dp header, stays fixed
│ (K) Bed W1-02 · Age 78           │
│ [ Overview | Timeline | People ] │  SegmentedTabs, sticky
├──────────────────────────────────┤
│            tab content           │
└──────────────────────────────────┘
```

- This is a stack screen above the tabs, but it keeps the floating nav and Quick Note circle. Tapping Quick Note here preselects this patient. Do not add another add-note button.
- Back returns to the previous screen. If there is no history, go to My Patients.
- SegmentedTabs: 48 dp high, brand50 track, white selected segment with slate600 text and a 2 dp brand500 underline. Show 2 segments when `isDementia` is false; do not show a disabled People segment.
- Changing tabs updates the `tab` param without adding a history entry, so Back leaves the patient in one tap.
- Unassigned patient opened by a direct link: show only name, bed and `Details restricted: assigned nurses only`. No tabs.

#### Overview

```
│ ┌ pendingBg ───────────────────┐ │
│ │ ◷ Needs confirmation       1 │ │
│ │ "Family brought a new tablet │ │
│ │ strip, 5 mg, for the morning."│ │
│ │ Medication · Lakshmi, 5:40 pm│ │
│ │ [        Review         ]    │ │
│ └──────────────────────────────┘ │
│ Medical                          │
│ ┌──────────────────────────────┐ │
│ │ ✓ Confirmed      Allergy     │ │
│ │ "Is allergic to penicillin." │ │
│ │ Confirmed by Asha on 21 Dec, …│ │
│ │ View source note           › │ │
│ └──────────────────────────────┘ │
│ ⓘ Check the prescription or      │
│   chart for dosing.              │
│ Preferences                      │
│ │ ♥ Enjoys the morning newspaper.│
│ │ ⊘ Avoid spicy food at dinner.│ │
│ Communication                    │
│ │ Hard of hearing, left ear    │ │
```

1. **Needs confirmation** (only when pending flags exist). pendingBg card, pending icon and heading. Each item shows quoted text, `{category} · {author}, {time}` and a slate600 `Review` button, 48 dp, that opens the ConfirmSheet.
2. **Medical.** Confirmed flags only.
   - StatusPill `Confirmed`, category, original text (`bodyStrong`), `Confirmed by {name} on {date}`, `View source note`.
   - Order: allergies, medication, then other. Allergy uses the critical icon and the word `Allergy`.
   - Medication adds the line `As recorded by {author} on {date}`.
   - Under the group, whenever a medication item exists, confirmed or pending, show an infoBg note: `Check the prescription or chart for dosing.`
3. **Preferences.** Confirmed `preference` and `avoid` items in one card. Tapping an item opens the SourceSheet.
4. **Care needs** (only when present). Accepted `care_need` items, care icon, same row style.
5. **Communication.** One line per entry in `communicationNeeds`.

Empty states: `No confirmed medical information.` · `No confirmed preferences yet.` · `No communication notes yet.` Never write "No allergies": missing data is not a medical statement.

#### Timeline

```
│ ┌ brand50, brand500 left bar ──┐ │
│ │ What changed since last shift│ │
│ │ Since 11:40 am · 2 notes     │ │
│ │ • ◷ "Asked for Meera twice…" │ │
│ │   Other · Needs confirmation │ │
│ │ • ✓ "Likes the radio on…"    │ │
│ │   Preference · Confirmed     │ │
│ │ [ Acknowledge handover ]     │ │
│ └──────────────────────────────┘ │
│ Today                            │
│ ●─┬ Lakshmi · 6:40 pm · English  │
│   │ "Likes the radio on while…"  │
│   │ [Preference · Confirmed]     │
│ ●─┴ ...                          │
│ Handover history               ⌄ │
```

1. **HandoverCard**, always first.
   - Title `What changed since last shift`; caption `Since {time} · {n} notes`. Get the time from `sinceForPatient` and the notes from `changesSince` (11.3).
   - List each proposal from those notes: original text, category, status. Pending items come first. Cap at 5, then `See all notes below`.
   - Notes that have no proposals appear as their original text.
   - Primary button `Acknowledge handover`, slate600, 56 dp, full width. Show it only when this patient has an unacknowledged handover.
   - Acknowledged state: swap the button for the confirmed line `✓ Acknowledged by {name}, {time}`, and use surface instead of brand50. The list then becomes `Nothing new since last shift.`, because the starting time has moved. The notes stay in the timeline below.
2. **Notes**, newest first, grouped under `Today`, `Yesterday` or the date. NoteCard, full variant: author, time, language, voice or typed icon with word, full original text, sync state, then a chip per proposal reading `{category} · {status}`. The status words are always `Confirmed`, `Needs confirmation` or `Not correct`.
3. **Handover history**, collapsed by default. Rows read `Shift ended {time} · Acknowledged by {name}` or `Shift ended {time} · Not acknowledged`.

**Acknowledging a handover:**
1. Tap `Acknowledge handover`. One tap is enough; do not add a confirmation dialog.
2. Set `acknowledgedBy` and `acknowledgedAt`, write an audit entry, play the success haptic.
3. Swap the button for the acknowledged line and show the toast `Handover acknowledged` with `Undo` for 5 seconds. Undo calls `undoAcknowledgeHandover`.
4. Home, My Patients and Central Log update from the same store value.
5. Acknowledging does **not** confirm any flag. If flags are pending, show below the line: `{n} items still need confirmation.` with a `Review` text button to Overview.

Empty states: no new notes, `Nothing new since last shift.`; no notes at all, `No notes for {name} yet. Tap + to add one.`

#### People

Shown only when `isDementia` is true.

```
│ People and familiar visitors     │
│ ┌──────────────────────────────┐ │
│ │ (96dp photo) Meera Iyer      │ │
│ │              Daughter        │ │
│ │ Visited to: bring family     │ │
│ │ photographs · 22 Dec         │ │
│ │ [   Show nurse prompt   ]    │ │
│ └──────────────────────────────┘ │
│ [ + Add visitor ]                │
│ Photos are for reminding the     │
│ patient. Not used for            │
│ identification.                  │
```

- Show visitors sorted by last visit. Show a search field, `Search by name or relationship`, only when there are more than 5.
- Visitor card: photo or initials avatar, name (`heading`), relationship, purpose, last visit. Each visitor record holds one visit.
- `Show nurse prompt` opens the full-screen card in 10.1.
- `Add visitor` is a secondary outlined button to `/visitor/new?patientId={id}`. It adds a person, not a note, so it does not break the single-capture rule.
- No camera shortcut, no matching, no suggested identity.
- Empty state: `No visitors recorded yet.` / `Add a family member or friend so nurses can remind {name} who they are.`

Accessibility for patient detail:
- Tabs use role `tab` with the selected state. Header name uses role `header`.
- Review: `Review {category}: {text}`. Acknowledge: `Acknowledge handover for {name}`.
- Visitor photo: `Photo of {visitor}, {relationship}`; without a photo, `No photo of {visitor}`.

Leave out: editing confirmed facts, deleting notes, dose calculators, vitals, care tasks, facial recognition.

### 8.4 Central Log

Route: `app/(tabs)/log.tsx`
Question it answers: **"What has happened across the facility?"**

```
┌──────────────────────────────────┐
│ Central Log                      │
│ [🔍 Search bed, name or note    ]│  52dp
│ (All)(My Patients)(To review)(…) │  FilterChips, scroll sideways
│ Today                            │
│ ┌──────────────────────────────┐ │
│ │ W1-02 · Kamala Iyer  6:40 pm │ │
│ │ "Likes the radio on while…"  │ │
│ │ Lakshmi · English · ☁ Synced │ │
│ │ ⚠ Handover not acknowledged  │ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ W1-07               3:40 pm  │ │
│ │ 🔒 Details restricted:       │ │
│ │    assigned nurses only      │ │
│ │ Lakshmi · తెలుగు · ☁ Synced    │ │
│ └──────────────────────────────┘ │
│ (⌂  ☺  ▤  ⋯)               ( + ) │
└──────────────────────────────────┘
```

- Use a `SectionList`, newest first, grouped by day. Search and filters stay fixed at the top.
- **LogEntry, assigned:** bed, patient name, time, original text clamped to 3 lines, author, language, sync state, handover state when unacknowledged. Tap opens that patient's Timeline.
- **LogEntry, not assigned:** bed, time, author, language, sync state, handover state. In place of the text, a lock icon and `Details restricted: assigned nurses only`. Hide the patient name, note text, proposals and category. The entry is not pressable.
- **Filters**, single select, default `All`:

| Chip | Shows |
|---|---|
| `All` | Every entry |
| `My Patients` | Entries for assigned patients |
| `To review` | Entries whose patient has an unacknowledged handover |
| `Not synced` | Entries with `syncStatus = "local"` |

- **Search** runs as the user types, ignores case, and combines with the active filter. For assigned entries it matches bed, patient name, author and note text. For restricted entries it matches **bed and author only**; matching hidden text would reveal it. Show a clear button when the field has text.
- When a search or filter is active, show `{n} entries` (`1 entry`) under the chips.

Empty states:
- Search: `No entries match "{query}".` with `Clear search`.
- Filter: `Nothing here right now.` with `Show all`.
- No notes at all: `No notes have been recorded yet.`

Accessibility: chips use role `button` with the selected state. Restricted entry: `Bed {bed}, note by {author}, {time}. Details restricted to assigned nurses.` Announce the result count politely after a search.

Leave out: exporting, date pickers, bulk actions, comments, requesting access.

### 8.5 More, Profile and Audit log

#### More

Route: `app/(tabs)/more.tsx`
Question it answers: **"Who am I signed in as, and is my work synced?"**

```
┌──────────────────────────────────┐
│ More                             │
│ ┌──────────────────────────────┐ │
│ │ (A) Asha                     │ │
│ │     Hindi, English         › │ │
│ └──────────────────────────────┘ │
│ Sync                             │
│ │ Offline mode            [ ○ ]│ │
│ │ 2 notes saved on this device,│ │
│ │ 14 synced.                   │ │
│ Prototype tools                  │
│ │ Switch nurse               › │ │
│ │ Audit log                  › │ │
│ │ Reset synthetic data         │ │
│ Prototype — synthetic data only. │
│ (⌂  ☺  ▤  ⋯)               ( + ) │
└──────────────────────────────────┘
```

Rows are at least 56 dp, grouped in surface cards.

- **Profile row** opens `/profile`.
- **Offline mode** switch. Caption when on: `New notes stay on this device.` When off: `Notes sync automatically.` Turning it off changes every `local` note to `synced` and shows `{n} notes synced`. This only changes store values; make no network call.
- **Switch nurse** opens a bottom sheet listing the 3 seeded nurses with avatar, name, languages and a check on the current one. Selecting one closes the sheet, updates every screen and shows `Now viewing as {name}`.
- **Audit log** opens `/audit`.
- **Reset synthetic data**, critical text. Opens a dialog: title `Reset synthetic data?`, body `This removes every note and change made in this demo.`, buttons `Cancel` and `Reset data`. Afterwards show `Demo data restored`.
- Footer: SafetyBanner text and app version.

#### Profile

Route: `app/profile.tsx`. Stack screen with Back.

- 88 dp initials avatar, name (`title`), languages.
- `People assigned to me`: compact rows with avatar, name and bed, opening the patient.
- `My recent notes`: the nurse's latest 5 notes, compact NoteCard. Mask any note whose patient is no longer assigned to them.
- Empty states: `No patients assigned to you yet.` · `You have not recorded any notes yet.`
- Read-only. No password, phone number, photo upload or edit button.

#### Audit log

Route: `app/audit.tsx`. Stack screen with Back. Question it answers: **"Who changed what, and when?"**

- Read-only `FlatList`, newest first, grouped by day.
- Row: action icon, sentence (`body`), time (`caption`). Sentence patterns: `{actor} created a note for bed {bed}` · `{actor} confirmed a flag for bed {bed}` · `{actor} marked a flag not correct for bed {bed}` · `{actor} acknowledged a handover for bed {bed}` · `{actor} undid an acknowledgement for bed {bed}` · `{actor} added a visitor for bed {bed}` · `{actor} changed a category for bed {bed}` · `{actor} synced a note for bed {bed}`. The entry's `detail` holds the bed ID.
- Use bed IDs, never patient names or note text, so this screen does not get around the Central Log masking.
- Empty state: `No activity recorded yet.`

Accessibility: Offline mode uses role `switch` with its state. Reset hint: `Removes all changes made in this demo.`

Leave out: login, logout, notification settings, themes, billing, help centre.

### 8.6 Shared components

Build these once in `src/components/` and reuse them. Do not restyle them per screen.

| Component | Spec |
|---|---|
| `SafetyBanner` | pendingBg, pending text, `caption`, warning icon, min height 32. Text: `Prototype — synthetic data only. Not for clinical use.` No dismiss button. Fixed under the status bar on every screen except Home, where it scrolls. |
| `Avatar` | Initials on brand50 with brand700 text. Sizes 40, 48, 56, 88, 96. Round, except the 96 visitor photo, which has radius 16. Photo when present. |
| `StatusPill` | Icon + word, `caption`, radius `pill`, height 28. Variants in the table below. |
| `CategoryChip` | Category icon + word on its tint: Preference confirmedBg, Avoid criticalBg, Care need careBg, Medication infoBg, Allergy criticalBg, Other `color.bg` with border. Lucide icons: `Heart`, `Ban`, `HeartHandshake`, `Pill`, `TriangleAlert`, `StickyNote`. |
| `NoteCard` | Compact: patient, bed, time, 2-line text, author, language. Full: adds full text, source, sync state, proposal chips. |
| `PrimaryButton` | slate600, white `bodyStrong`, height 56, radius `pill`. Pressed: slate700 and scale 0.98. Disabled: border colour fill with muted text. |
| `SecondaryButton` | Surface, 1.5 dp slate600 border, slate600 text, height 56. |
| `BottomSheet` | Built on React Native `Modal` (transparent, `onRequestClose` closes it), so it sits above the nav. Surface, top radius `lg`, grab handle, ink scrim at 48%. Closes by swipe, scrim tap, Android Back or the Close button. |
| `Toast` | One `<ToastHost />` in `app/_layout.tsx`, after `FloatingNav`. Ink fill, white text, sits 16 dp above the nav, 3 s, or 5 s with Undo. Announced to screen readers. |
| `EmptyState` | 40 dp icon in brand500, `heading` line, optional `body` line, optional one button. |

| StatusPill | Icon | Text / background |
|---|---|---|
| `Confirmed` | check | confirmed / confirmedBg |
| `Needs confirmation` | clock | pending / pendingBg |
| `Not correct` | cross | muted / `color.bg` |
| `{n} to do` | warning | critical / criticalBg |
| `Up to date` | check | confirmed / confirmedBg |
| `On this device` | phone | pending / pendingBg |
| `Synced` | cloud check | info / infoBg |

#### ConfirmSheet

Opened from Home, Overview, and any pending item or chip on the Timeline. This is the only place a pending flag is confirmed after its note has been saved.

```
┌──────────────────────────────────┐
│               ───                │
│ Is this correct?                 │  title
│ Raghunath Patil · Bed W1-04      │
│ [Medication]                     │
│ "Family brought a new tablet     │  bodyStrong, full text
│ strip, 5 mg, for the morning."   │
│ ┌ Source note ─────────────────┐ │
│ │ Full original note           │ │
│ │ As recorded by Lakshmi Reddy │ │
│ │ on 24 Dec                    │ │
│ └──────────────────────────────┘ │
│ ⓘ Check the prescription or      │
│   chart for dosing.              │
│ [           Confirm            ] │
│ [         Not correct          ] │
│            Decide later          │
└──────────────────────────────────┘
```

- Show the full source note in its original language, never clamped. Highlight the matching sentence with brand50.
- Show the dosing line for medication only.
- `Confirm` (PrimaryButton): call `decideProposal(…, 'accepted')`, play the success haptic, show `Confirmed` with `Undo`.
- `Not correct` (SecondaryButton): call `decideProposal(…, 'rejected')`, which removes it from the pending list. The source note stays unchanged on the Timeline. Show `Marked not correct` with `Undo`.
- `Undo` calls `decideProposal(…, 'pending')`.
- When `needsManualCategory` is true, show `Choose a category` with six chips above the buttons, and disable `Confirm` until one is chosen. Keep the choice in local sheet state. On `Confirm`, call `setProposalCategory`, then `decideProposal(…, 'accepted')`. Closing the sheet discards the choice.
- `Decide later` and closing the sheet change nothing.
- Handle one flag at a time. Do not offer "Confirm all" and do not preselect an answer.
- Move screen-reader focus to the title on open and back to the triggering row on close.

#### SourceSheet

Read-only version of the same sheet, opened by `View source note` or a preference row. Shows the full original text, author, date and time, language, voice or typed, and who confirmed it. One button: `Close`.

## 9. Quick Note flow

Quick Note is the only way to capture a note. The nav panel picks the patient and the method; these routes do the rest.

| Route | Screen | Next |
|---|---|---|
| `/note/record?patientId=` | Recording | `router.replace('/note/review')` |
| `/note/type?patientId=` | Typing | `router.push('/note/review')` |
| `/note/review` | Review, then saved state | Patient timeline or Home |

Present all three as full-screen routes with the tab bar hidden. Keep the work in progress in `store.draft`, not in route params. Do not put note text in a URL.

If `/note/record` or `/note/type` opens without a valid `patientId`, show the patient picker (assigned patients only, 64 dp rows) under the title "Who is this note about?" Never guess a patient.

Show the patient name and bed ID in the header of every step. This is the wrong-patient check; do not remove it to save space.

### 9.1 Record (simulated)

```
┌──────────────────────────────┐
│ ✕        Voice note          │
│ Kamala Iyer · W1-02          │
│ [English] [हिन्दी] [తెలుగు]     │  language chips, 48 high
│                              │
│      ▂ ▅ ▇ ▃ ▆ ▂ ▅ ▃         │  brand500 bars
│           0:12               │  32/40, tabular numbers
│      ● Recording             │  critical red dot + words
│                              │
│         (  ■ Stop  )         │  88 circle, slate600
│   Demo: the microphone is    │
│   off. Nothing is recorded.  │  muted 14/20
└──────────────────────────────┘
```

- Start the simulation on mount. Fire one medium haptic on start and one on stop.
- Waveform: 24 bars, 4 wide, 4 gap, height 8–56. Each bar is how loud a tenth of a second was, newest on the right. Quiet rooms stay flat. If the microphone is refused, the bars stay flat and the timer keeps running.
- Lock the language chips after 1 second of recording. To change language later, the nurse uses "Record again" on the review screen.
- Stop is disabled for the first second. Stop automatically at 2:00.
- On stop, show "Preparing transcript…" for 600 ms, put the sample transcript for the chosen language in the draft and go to review.
- Read loudness with `useAudioStream` from `expo-audio`. Never write the sound to a file or keep it. The microphone is on only while this screen is in front and recording. The text under Stop says whether it is on. Clear every timer on unmount.
- Pause the timer when the app goes to the background; resume it on return.

Sample transcripts (`src/data/sampleTranscripts.ts`):

| Language | Text |
|---|---|
| `en-IN` | Prefers tea after the evening walk. Refuses the blue blanket. Took one tablet after dinner. |
| `hi-IN` | शाम की सैर के बाद चाय पसंद है। नीला कंबल नहीं चाहिए। |
| `te-IN` | సాయంత్రం నడక తర్వాత టీ ఇష్టం. నీలం దుప్పటి వద్దు. |

### 9.2 Type

```
┌──────────────────────────────┐
│ ✕        Typed note          │
│ Kamala Iyer · W1-02          │
│ [English] [हिन्दी] [తెలుగు]     │
│ ┌──────────────────────────┐ │
│ │ What did you notice?     │ │  autofocus, multiline,
│ │                          │ │  min height 200
│ └──────────────────────────┘ │
│ [       Review note        ] │  56, pinned above keyboard
└──────────────────────────────┘
```

- Default the language to the current nurse's first language. The chip labels the note; it does not switch the keyboard or translate anything.
- Disable "Review note" while the trimmed text is empty. Limit text to 1,000 characters; show the count from 900.
- Turn autocorrect off (`autoCorrect={false}`). A silently corrected medicine name is a safety risk.

### 9.3 Review

```
┌──────────────────────────────┐
│ ‹        Review note         │
│ Kamala Iyer · W1-02          │
│ ⓘ Sample transcript — voice  │  info pair, voice only
│   recognition is not         │
│   connected yet.             │
│ ORIGINAL NOTE    Record again│
│ ┌──────────────────────────┐ │
│ │ editable text            │ │
│ └──────────────────────────┘ │
│ WHAT THIS NOTE SAYS          │
│ ┌ Medication ◷ Needs confirm┐│  pending pair
│ │ "Took one tablet after    ││
│ │  dinner."                 ││
│ │ Check the prescription or ││
│ │ chart for dosing.         ││
│ │ [ Not correct ] [ Confirm ]││  48 high, equal width
│ └───────────────────────────┘│
│ 1 confirmed · 2 need checking│
│ [         Save note        ] │
└──────────────────────────────┘
```

- Run `parseNote` on entry and 300 ms after the last edit. Keep a decision only if both the sentence text and its category are unchanged; every other proposal returns to pending.
- Before saving, flush the pending parse so the saved proposals always match the saved text.
- **Every proposal starts pending.** Order medication and allergy first. Never add a "Confirm all" button.
- In code the states are `accepted`, `rejected` and `pending`. On screen they always read `Confirmed`, `Not correct` and `Needs confirmation`. The buttons read `Confirm` and `Not correct`.
- On this screen, change items with `updateDraft({ proposals })`. Set `decidedBy` and `decidedAt` with each decision and clear both when an item returns to pending. `decideProposal` is only for saved notes.
- Tapping the selected decision again returns it to pending. Show each state with an icon and a word, never colour alone.
- Saving with pending proposals is allowed. They appear on the patient as "Needs confirmation" and can be decided there.
- A Hindi or Telugu note gives one uncategorised proposal. Show "Choose a category" with six chips. Disable Confirm until one is chosen. Do not translate the text.
- Label the card area "Sorted by simple keyword rules. Check every line."

### 9.4 States

| State | Behaviour and copy |
|---|---|
| Empty transcript | Hide proposals, disable Save. "There is no text to save. Type the note or record again." |
| Leave with text or an active recording | Use `usePreventRemove` from `expo-router`. On Record, guard only while recording. On Type and Review, guard only while the draft has unsaved text. Turn the guard off before the app's own navigation (next step, save, discard). For a typed note, Back on Review returns to Type with the draft kept and no sheet. Otherwise intercept ✕, Android back and swipe back. Sheet: "Discard this note?" / "It has not been saved." / [Keep editing] [Discard note]. Keep editing is primary. |
| Leave with nothing entered | Close at once, no sheet. |
| Record again (voice notes only) | Goes to `/note/record` with `router.replace`. After edits, first show a sheet: "Replace this text?" / "Your edits will be lost." / [Keep text] [Record again]. |
| Double tap on Save | Disable Save on the first press. Create one note only. |
| Saved | Replace the review content: check icon in the confirmed pair, "Note saved", "Kamala Iyer · 9:40 pm", sync line, [View timeline] primary, [Done] secondary. Do not dismiss automatically. Keep `savedNoteId` in local state and draw this view from it, because saving clears the draft. View timeline: `router.dismissAll()`, then push `/patient/{id}?tab=timeline`. Done: `router.dismissAll()`, then go to `/`. With no draft and no `savedNoteId`, redirect to Home. |
| Nurse switched with a draft open | Clear the draft. |

Sync line: "Saved on this device." when offline mode is on, otherwise "Saved and synced." Add "2 items need confirmation." when any proposal is pending.

## 10. Dementia visitors

Show the People tab only when `patient.isDementia` is true. Redirect `/visitor/new` to the patient if the patient is not a dementia patient or not assigned to the current nurse.

### 10.1 People tab

```
┌──────────────────────────────┐
│ ┌────┐ Meera Iyer            │  photo 96×96, radius 16
│ │ MI │ Daughter              │  initials if no photo
│ └────┘ They visited to: bring │
│        family photographs    │
│        22 Dec                │
│ [     Show nurse prompt    ] │
│ [       + Add visitor      ] │  secondary button
│ Photos are for reminding the │
│ patient. Not used for        │
│ identification.              │
└──────────────────────────────┘
```

- "Show nurse prompt" opens a full-screen card: photo 240 square, then `title` text: **"This is Meera Iyer, daughter. They visited to bring family photographs."** Build it exactly as `This is ${name}, ${relationship.toLowerCase()}. They visited to ${visitPurpose}.`
- Under it, in muted text: "Recorded by Asha Deshmukh, 22 Dec, 4:15 pm. Confirm who the visitor is before you use this card." Add a `Close` button. Keep the screen awake with `expo-keep-awake` while it is open.
- Look visitors up by name or by choosing a record from the list. Never add face detection, face matching or automatic suggestions.

### 10.2 Add visitor

| Field | Rule |
|---|---|
| Name | Required, trimmed, max 60 |
| Relationship | Required. Chips: Daughter, Son, Spouse, Sibling, Friend, Other (Other opens a text field) |
| Purpose of visit | Required, max 80. Prefix shown inside the form: "They visited to…". Helper: "Start with an action, for example: bring family photographs". Strip a trailing full stop. |
| Photo | Optional. [Take photo] [Choose photo], then [Replace] [Remove] |
| Consent | Unchecked by default: "Visitor or responsible family member consents to this record" |

- Place consent **above** the photo buttons, and disable those buttons until it is checked. Consent comes before the photograph.
- If consent is unchecked later, remove the photo and disable Save.
- Hide the "Save visitor" bar while the keyboard is open, so the fields keep the space. Scrolling the form closes the keyboard.
- "Save visitor" stays disabled until the required fields and consent are complete. Show a field's error when the nurse leaves it empty, and show the consent message as helper text until the box is ticked. Enforce consent again inside `addVisitor`; throw if it is false.
- Use `expo-image-picker` with `mediaTypes: ['images']`, `quality: 0.6`. Call `requestCameraPermissionsAsync` only when "Take photo" is pressed. Handle `canceled` silently.
- Store only the returned URI, in memory. Do not upload it or save it to the gallery.
- Camera denied: "Camera access is off. You can choose a photo or save without one."
- Use the same discard sheet as notes: "Discard this visitor?"

## 11. Mock data and store

### 11.1 Types (`src/data/types.ts`)

```ts
import type { Category } from '@/lib/parseNote';
export type { Category };

export type Language = 'en-IN' | 'hi-IN' | 'te-IN';
export type Decision = 'pending' | 'accepted' | 'rejected';
export type SyncStatus = 'local' | 'synced';

export type Nurse = { id: string; name: string; languages: Language[]; assignedPatientIds: string[] };

export type Patient = {
  id: string; name: string; bedId: string; age: number;
  photoUri: string | null; isDementia: boolean; communicationNeeds: string[];
};

export type Proposal = {
  id: string; category: Category; text: string; status: Decision;
  needsManualCategory: boolean; decidedBy: string | null; decidedAt: number | null;
};

export type Note = {
  id: string; patientId: string; authorId: string; timestamp: number;
  language: Language; originalText: string; source: 'voice' | 'typed';
  isSampleTranscript: boolean; syncStatus: SyncStatus; proposals: Proposal[];
};

export type Handover = {
  id: string; patientId: string; shiftEndAt: number;
  acknowledgedBy: string | null; acknowledgedAt: number | null;
};

export type Visitor = {
  id: string; patientId: string; name: string; relationship: string; visitPurpose: string;
  visitedAt: number; consentGiven: true; consentRecordedBy: string; photoUri: string | null;
};

export type AuditEntry = {
  id: string; timestamp: number; actorId: string;
  action: 'create' | 'edit' | 'confirm' | 'reject' | 'acknowledge' | 'undo' | 'sync';
  entity: 'note' | 'proposal' | 'handover' | 'visitor'; entityId: string; detail: string;
};

export type Draft = {
  patientId: string; source: 'voice' | 'typed'; language: Language; text: string;
  isSampleTranscript: boolean; proposals: Proposal[];
};
```

Do not store medical flags or preferences on the patient. Derive them from proposals, so every fact always has its source note:

| Accepted category | Appears in Overview as |
|---|---|
| `preference`, `avoid` | Preferences |
| `care_need` | Care needs |
| `medication`, `allergy` | Medical, with “Confirmed by {name} on {date}” |
| `other` | Timeline only |

### 11.2 Store (`src/store/useAppStore.ts`)

State: `nurses, patients, notes, handovers, visitors, audit, currentNurseId, offline, draft`.

| Action | Effect | Audit |
|---|---|---|
| `startDraft(patientId, source, language)` | Replaces the draft | None |
| `updateDraft(patch)` / `clearDraft()` | Edits or clears the draft | None |
| `saveNote()` | Creates the note as `local`, clears the draft, returns the ID; calls `syncNow()` if not offline | `create note`, plus `confirm` or `reject` per decided proposal |
| `decideProposal(noteId, proposalId, status)` | Sets status, `decidedBy`, `decidedAt`; pending clears both | `confirm`, `reject` or `edit` |
| `setProposalCategory(noteId, proposalId, category)` | Manual category; clears `needsManualCategory`; status returns to pending | `edit proposal` |
| `acknowledgeHandover(id)` | Sets `acknowledgedBy` and `acknowledgedAt` once | `acknowledge handover` |
| `undoAcknowledgeHandover(id)` | Clears `acknowledgedBy` and `acknowledgedAt` | `undo handover` |
| `addVisitor(input)` | Requires consent, adds the visitor | `create visitor` |
| `setOffline(on)` | Sets the toggle; turning it off calls `syncNow()` | None |
| `syncNow()` | Flips every `local` note to `synced`. No network. | One `sync` entry per note |
| `switchNurse(id)` | Changes nurse, clears the draft | None |
| `resetData()` | Rebuilds the seed with fresh timestamps | Clears the log |

- Write the audit entry in the same `set()` call as the change it records.
- In `saveNote`, `decideProposal`, `setProposalCategory`, `acknowledgeHandover`, `undoAcknowledgeHandover` and `addVisitor`, do nothing if the patient is not assigned to the current nurse.
- Do not add `persist`, AsyncStorage or any other storage. Data resets on restart.
- **Zustand 5 trap:** a selector that returns a new array or object causes an infinite render loop. Select raw slices (`useAppStore(s => s.notes)`) and derive with `useMemo`.

### 11.3 Derived helpers (`src/lib/`)

```ts
// handover.ts
export type Change = { note: Note; accepted: Proposal[]; pending: Proposal[] };

export function changesSince(notes: Note[], patientId: string, since: number): Change[] {
  return notes
    .filter((n) => n.patientId === patientId && n.timestamp > since)
    .sort((a, b) => b.timestamp - a.timestamp)
    .map((note) => ({
      note,
      accepted: note.proposals.filter((p) => p.status === 'accepted'),
      pending: note.proposals.filter((p) => p.status === 'pending'),
    }));
}

// Everything since the last handover someone acknowledged; 0 means show all.
export function sinceForPatient(handovers: Handover[], patientId: string): number {
  return Math.max(0, ...handovers
    .filter((h) => h.patientId === patientId && h.acknowledgedAt !== null)
    .map((h) => h.shiftEndAt));
}

// facts.ts
export const needsConfirmation = (p: Proposal) => p.status === 'pending';
```

Every undecided item counts, "Other" included, so a patient is never "Up to date" while a note still waits. "Needs attention" on Home and the badge on a patient card both use the same two tests: any `needsConfirmation` proposal, or any handover with `acknowledgedAt === null`.

### 11.4 Parser (`src/lib/parseNote.ts`)

Use this file as written. It is a keyword stub, not medical understanding. Precedence: **allergy → medication → avoid → preference → care need → other**. Medical categories win, so "Refuses the evening tablet." becomes a medication item the nurse must accept.

```ts
export type Category = 'allergy' | 'medication' | 'avoid' | 'preference' | 'care_need' | 'other';
export type ParsedProposal = { category: Category; text: string; needsManualCategory: boolean };

// Order is precedence. The first match wins; one sentence gives one proposal.
const RULES: [Category, RegExp][] = [
  ['allergy', /\b(allergy|allergies|allergic)\b/i],
  ['medication', /\b(medicines?|tablets?|insulin|doses?|prescribed)\b|(^|[^a-z])mg\b/i],
  ['avoid', /\b(refuses|dislikes|avoid(s|ed|ing)?)\b|\bdoesn['’]t like\b|\bwon['’]t\b/i],
  ['preference', /\b(likes|prefers|wants|enjoys)\b/i],
  ['care_need', /\b(falls?|falling|fallen|pain|painful|confused|agitated|wandering|needs help)\b/i],
];
const TITLE = /(^|\s)(mr|mrs|ms|dr)$/i;

export function splitSentences(text: string): string[] {
  const out: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (!'.!?\n'.includes(c)) continue;
    if (c === '.' && /\d/.test(text[i - 1] ?? '') && /\d/.test(text[i + 1] ?? '')) continue; // 2.5 mg
    if (c === '.' && TITLE.test(text.slice(start, i))) continue; // Dr. Rao
    while (i + 1 < text.length && '.!?'.includes(text[i + 1])) i++;
    out.push(text.slice(start, i + 1).trim());
    start = i + 1;
  }
  out.push(text.slice(start).trim());
  return out.filter((s) => /[\p{L}\p{N}]/u.test(s));
}

export function parseNote(text: string, language: string): ParsedProposal[] {
  const whole = text.trim();
  if (!whole) return [];
  if (!language.startsWith('en')) return [{ category: 'other', text: whole, needsManualCategory: true }];
  return splitSentences(whole).map((s) => ({
    category: RULES.find(([, re]) => re.test(s))?.[0] ?? 'other',
    text: s,
    needsManualCategory: false,
  }));
}
```

Test these cases (`parseNote.test.ts`). Every proposal text must be an exact substring of the input.

| Input | Expected |
|---|---|
| Mr X is allergic to penicillin | allergy |
| No known allergies. | allergy |
| Given 500mg at 9 pm. | medication |
| Given 2.5 mg at night. | medication, one proposal |
| Refuses the evening tablet. | medication |
| Dislikes loud television. | avoid |
| Doesn’t like cold water. / Doesn't like cold water. | avoid for both apostrophes |
| Won’t sit near the window. | avoid |
| Likes tea but dislikes coffee. | avoid |
| Likes old film songs. | preference |
| Had a fall near the bathroom. | care_need |
| Watched the waterfall programme. | other |
| Rain is likely today. | other |
| Dr. Rao visited. | other, one proposal |
| Slept well. Wants the fan off!⏎Needs help standing | other, preference, care_need |
| उन्हें चाय पसंद है। रात में दर्द था। (`hi-IN`) | one other, full text, `needsManualCategory` |
| Empty or spaces only | no proposals |

Known limits: it does not understand negation ("No pain today" is a care need) or context. That is why nothing is accepted automatically.

### 11.5 Seed data (`src/data/mock.ts`)

Export `buildSeed(now: number)`. Compute times with `const ago = (h: number) => now - h * 3_600_000`. Build proposals by running `parseNote` on the text, then apply the decisions below in order (A accepted, P pending). For accepted items, set `decidedBy` to the author and `decidedAt` to the note time. All people are invented.

| ID | Nurse | Languages | Patients |
|---|---|---|---|
| n1 (default) | Asha Deshmukh | Hindi, English | p1, p2 |
| n2 | Lakshmi Reddy | Telugu, English | p3, p4 |
| n3 | Daniel Thomas | English | p5, p6 |

n1 is the exception to "first language" order: store `['en-IN', 'hi-IN']` so the demo opens in English.

| ID | Patient | Bed | Age | Dementia | Communication needs |
|---|---|---|---|---|---|
| p1 | Kamala Iyer | W1-02 | 78 | Yes | Speak slowly; use short sentences |
| p2 | Raghunath Patil | W1-04 | 81 | No | Hard of hearing in the left ear |
| p3 | Venkat Rao | W1-07 | 74 | No | Prefers Telugu |
| p4 | Savitri Naidu | W2-01 | 83 | Yes | Prefers Telugu; face her when speaking |
| p5 | George Mathew | W2-03 | 76 | No | Wears glasses for reading |
| p6 | Noor Begum | W2-06 | 80 | No | Give extra time to answer |

| Note | Patient | Author | Hours ago | Source | Original text | Decisions |
|---|---|---|---|---|---|---|
| s1 | p1 | n2 | 3 | typed | Likes the radio on while eating. Gets confused after sunset and needs help finding the room. | A, A |
| s2 | p1 | n3 | 5 | voice | Asked for Meera twice this evening. Won’t eat if the plate is too full. | P, A |
| s3 | p1 | n1 | 26 | voice | कमला जी को सुबह की चाय में चीनी नहीं चाहिए। | A, category set to `avoid`, `needsManualCategory: false` |
| s4 | p2 | n2 | 4 | typed | Family brought a new tablet strip, 5 mg, for the morning. | **P** |
| s5 | p2 | n3 | 14 | typed | Enjoys the morning newspaper. Avoid spicy food at dinner. | A, A |
| s6 | p2 | n1 | 28 | typed | Knee pain while climbing the steps. | A |
| s7 | p3 | n2 | 6 | voice | వెంకట్ గారికి రాత్రి గదిలో లైట్ వెలుగుతూ ఉండాలి. | **P**, needs a category |
| s8 | p3 | n1 | 20 | typed | Is allergic to penicillin. Prefers a bath before breakfast. | A, A |
| s9 | p4 | n2 | 7 | typed | Prefers to be called Amma. | A |
| s10 | p4 | n3 | 15 | typed | Was agitated during the thunderstorm and settled with music. | A |
| s11 | p5 | n3 | 8 | typed | Likes to sit in the garden after tea. | A |
| s12 | p5 | n1 | 22 | typed | Refuses help with buttons. Give time to finish. | A, P |
| s13 | p6 | n3 | 9 | typed | Wants the window open at night. | A |
| s14 | p6 | n2 | 23 | typed | Dislikes milk in the evening. | A |

Developer gloss only, never shown in the app: s3 "Kamala does not want sugar in her morning tea"; s7 "Venkat needs a light on in his room at night".

- Seed notes are all `synced`, with `isSampleTranscript: false`. Authors differ from the assigned nurse because they worked an earlier shift.
- Handovers: every patient has one from 10 hours ago, acknowledged by the assigned nurse 9.5 hours ago. p1 also has one from 2 hours ago with `acknowledgedBy: null`.
- Expected default Home: 2 patients; attention shows Kamala Iyer (handover), then Raghunath Patil (medication). Kamala's "What changed since last shift" shows s1 and s2.

| Visitor | Patient | Relationship | Purpose | Visited | Recorded by |
|---|---|---|---|---|---|
| Meera Iyer | p1 | Daughter | bring family photographs | 50 hours ago | n1 |
| Suresh Iyer | p1 | Son | celebrate a birthday | 170 hours ago | n1 |

Both have `consentGiven: true` and `photoUri: null`.

## 12. Wording, punctuation and languages

Keep all interface text in `src/constants/copy.ts`. Write for a tired nurse reading at arm's length: short words, one idea per line.

### 12.1 Punctuation and case

| Rule | Do | Do not |
|---|---|---|
| Sentence case everywhere | Needs attention | Needs Attention |
| Tab names are proper names | My Patients, Quick Note, Central Log | my patients |
| Small section labels may be capitals by style only; store them in sentence case | `textTransform: 'uppercase'` | "RECENT ACTIVITY" in the copy file |
| Full stop on full sentences; none on titles, buttons, chips or labels | Note saved | Save note. |
| No exclamation marks | Note saved | Note saved! |
| Middle dot between facts, spaces both sides | W1-02 · 9:40 pm | W1-02, 9:40 pm |
| En dash for ranges, no spaces | 2–10 pm | 2-10 pm |
| Em dash only in the two fixed notices | Prototype — synthetic data only. | Saved — synced |
| Single ellipsis character for work in progress | Preparing transcript… | Preparing transcript... |
| Curly quotes and apostrophes in interface text | “Doesn’t like” | "Doesn't like" |
| Numerals for every count, with correct plurals | 1 item needs confirmation | One items |

Never apply these rules to a note. Show note text exactly as recorded, including its spelling, case and punctuation.

Fixed text, copy exactly:
- `Prototype — synthetic data only. Not for clinical use.`
- `Sample transcript — voice recognition is not connected yet.`
- `Check the prescription or chart for dosing.`
- `As recorded by {author} on {date}`
- `Details restricted: assigned nurses only`
- `Photos are for reminding the patient. Not used for identification.`

### 12.2 Buttons

Use a verb, plus a noun when the object is not obvious: Record voice, Type note, Review note, Save note, Confirm, Not correct, Acknowledge handover, Add visitor, Save visitor, Take photo, Choose photo, Discard note, Keep editing, Reset data. Never use OK, Yes, No, Submit or Click here.

### 12.3 Dates, times and beds

Write one formatter, `src/lib/format.ts`; do not depend on `Intl` output, which differs between devices. Show device local time.

| Case | Format |
|---|---|
| Under 1 minute | Just now |
| Under 60 minutes | 12 min ago |
| Today | 9:40 pm |
| Yesterday | Yesterday, 9:40 pm |
| Older, this year | 22 Dec, 9:40 pm |
| Another year | 22 Dec 2025, 9:40 pm |
| Confirmations, medication and audit | Always the full date and time: 24 Dec, 9:40 pm. This is what `{date}` means in “As recorded by” and “Confirmed by” |

Use 12-hour time, lower-case am and pm, no leading zero on the hour. Midnight is 12:00 am. Write bed IDs as `W1-04`: ward, hyphen, two digits. Give them the accessibility label "Ward 1, bed 4".

### 12.4 Glossary and banned words

| Use | Meaning | Never use |
|---|---|---|
| Patient | Person receiving care | Resident, inmate, case, user |
| Nurse | Person signed in | Staff, caretaker, admin (in the interface) |
| Note | One recorded entry | Log, record, memo |
| Needs confirmation | Not yet checked by a nurse | Unverified, AI suggestion |
| Confirmed | Accepted by a named nurse | Verified, approved, safe |
| Handover | Passing care to the next shift | Handoff, shift report |
| Visitor | Person recorded in People | Match, identified person |
| Synced / Saved on this device | Local sync state | Uploaded, pushed |

Also ban: demented, sufferer, difficult, refused care (as a label), smart, AI-powered, oops, sorry, please, simply, successfully.

### 12.5 Error copy

Empty states are listed with each screen in section 8.

| Place | Copy |
|---|---|
| Required field | Enter the visitor’s name. |
| Consent missing | Consent is needed before you can save. |
| Photo failed | The photo could not be opened. Choose another one. |
| Record not found | This record is no longer available. [Go to Home] |

Say what happened, then what to do. Do not blame the nurse and do not show error codes.

### 12.6 Hindi and Telugu

- Interface text is English in this template. Notes stay in the language they were recorded in. Never translate, transliterate or summarise a note, and never offer a translate button.
- Show a language tag on every note: `English`, `हिन्दी`, `తెలుగు`.
- Load Noto Sans Devanagari and Noto Sans Telugu at 400 and 600. Choose the font from `note.language`. Do not use a Latin-only font and hope for fallback.
- Set Hindi and Telugu note text at 17/30; Latin body stays 16/24. Vowel signs above and below the line clip at tighter line heights, so never fix the height of a text container.
- For these scripts use `letterSpacing: 0`, no italics, no capitals styling and no weight without a loaded font file.
- Set `accessibilityLanguage` on iOS to `note.language` so VoiceOver uses the right voice.
- Do not truncate medication or allergy text in any language. Other previews follow the clamp rule at the start of section 8.
- Have a Hindi reader and a Telugu reader check the sample transcripts and seed notes before the demo.

## 13. Build order

Finish and run each stage before starting the next.

1. **Set up.** Create the project, remove the web parts, add fonts, tokens and the mock store. The app opens on a blank Home.
2. **Navigation.** Build the four tabs, the floating bar, and the Quick Note panel with its morph. Get this right before any screen content. It is the signature of the app.
3. **Shared components.** Section 8.6.
4. **Home and My Patients.**
5. **Patient detail** with its tabs.
6. **Quick Note** screens: record, type and review.
7. **Central Log, More, Profile and Audit log.**
8. **Visitors.**
9. **Check** everything in section 14.

## 14. Checklist

**Platform**
- [ ] `app.json` lists only `ios` and `android`. `react-native-web` is not installed.
- [ ] The app opens in Expo Go on a real phone, and `npx tsc --noEmit`, `npx expo-doctor` and `npm test` pass.
- [ ] In flight mode, a standalone build works fully. There are no network calls in `src` or `app`.

**Navigation**
- [ ] The bar shows Home, My Patients, Central Log, More, then the separate Quick Note button.
- [ ] Every label is fully visible on a 360 dp wide phone. My Patients and Central Log use two lines.
- [ ] Quick Note grows out of the bar and the plus becomes a cross. The cross, the scrim and Android back all close it.
- [ ] Opening Quick Note from a patient's screen selects that patient.
- [ ] There is no other way to start a note.
- [ ] With reduced motion on, the panel opens and closes instantly.

**Reading**
- [ ] No white text on `brand500` or `brand600`.
- [ ] No hex or rgba values outside `tokens.ts`, except in `app.json`.
- [ ] Every status has an icon and a word.
- [ ] At the largest system font size nothing important is cut off.
- [ ] Hindi and Telugu notes display fully, with no clipped marks.

**Care rules**
- [ ] Typing "Mr Rao is allergic to penicillin." gives a pending allergy that is not among the confirmed items until a nurse confirms it.
- [ ] Unassigned patients' notes are masked in the Central Log.
- [ ] The People tab appears only for dementia patients.
- [ ] A visitor cannot be saved without the consent tick.
- [ ] A Hindi note is stored exactly as entered.
- [ ] Switching nurse changes Home, My Patients and the masking.

**The real test**
- [ ] Someone who has not seen the app looks at Home for 10 seconds, then says which patient needs attention and why.

