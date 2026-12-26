import type { AuditEntry, Category, Language, Role } from '@/data/types';
import type { AuthError } from '@/lib/auth';
import type { PartOfDay } from '@/lib/day';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const notes = (n: number) => plural(n, 'note', 'notes');

export const languageName: Record<Language, string> = {
  'en-IN': 'English', 'hi-IN': 'हिन्दी', 'te-IN': 'తెలుగు',
};
export const languageNameEnglish: Record<Language, string> = {
  'en-IN': 'English', 'hi-IN': 'Hindi', 'te-IN': 'Telugu',
};
export const languages: Language[] = ['en-IN', 'hi-IN', 'te-IN'];

export const categoryName: Record<Category, string> = {
  preference: 'Preference', avoid: 'Avoid', care_need: 'Care need',
  medication: 'Medication', allergy: 'Allergy', other: 'Other',
};

export const roleName: Record<Role, string> = { nurse: 'Nurse', caretaker: 'Caretaker' };

export const copy = {
  banner: 'Prototype — synthetic data only. Not for clinical use.',
  sampleTranscript: 'Sample transcript. Voice recognition is not connected yet.',
  dosing: 'Check the prescription or chart for dosing.',
  recordedBy: (author: string, date: string) => `As recorded by ${author} on ${date}`,
  confirmedBy: (name: string, date: string) => `Confirmed by ${name} on ${date}`,
  confidential: {
    log: (home: string) => `Confidential. Only staff at ${home} can see this log. Use it to give care, and do not copy, photograph or share it outside the home.`,
    patient: (nurse: string) => (nurse
      ? `Confidential. ${nurse} looks after this patient. You can read the record to give care, but only ${nurse} can change it.`
      : 'Confidential. You can read the record to give care, but not change it.'),
    agree: 'I will keep patient information confidential, use it only to give care, and not share it outside the home',
  },
  photoNotice: 'Photos are for reminding the patient. Not used for identification.',
  notFound: 'This record is no longer available.',
  goHome: 'Go to Home',

  auth: {
    signIn: 'Sign in', signInHelp: 'Use your account and the details of your care home.', signInHelpServer: 'Use your work account.', busy: 'Signing in…',
    signUp: 'Create account', signUpHelp: 'For new nurses and caretakers.',
    toSignUp: 'New here? Create an account', signOut: 'Sign out',
    about: 'About you', home: 'Your care home', account: 'Your account',
    name: 'Full name', role: 'Your role', email: 'Email', password: 'Password', passwordHelp: 'At least 8 characters. This is a prototype, so do not use a real password.',
    show: 'Show', hide: 'Hide', showPassword: 'Show password', hidePassword: 'Hide password',
    orgName: 'Organization name', orgCode: 'Organization ID',
    orgHelp: 'Your manager has both. They decide which patients and log you can see.',
    language: 'Preferred language', languageHelp: 'Notes in other languages will offer to switch to this one.',
    fixErrors: 'Check the fields marked in red.',
    demo: 'Fill in demo details',
    welcome: (name: string, home: string) => `Welcome, ${name}. You are signed in to ${home}.`,
    missing: {
      name: 'Enter your full name.', role: 'Choose your role.', email: 'Enter your email.', password: 'Enter your password.',
      orgName: 'Enter the organization name.', orgCode: 'Enter the organization ID.', language: 'Choose a language.',
      confidential: 'Agree to this before you create an account.',
    },
    errors: {
      email: 'Enter a full email address, for example asha@example.com.', password: 'Use at least 8 characters.',
      organization: 'This name and ID do not match a care home. Check both with your manager.',
      credentials: 'The email or password is wrong for this care home.',
      account: 'The email or password is wrong.', server: 'You are not signed in. Try again.',
      taken: 'This email already has an account. Sign in instead.',
    } satisfies Record<Exclude<AuthError, 'missing'>, string>,
  },

  common: {
    back: 'Back', close: 'Close', cancel: 'Cancel', undo: 'Undo', confirm: 'Confirm', notCorrect: 'Not correct',
    you: 'you', voice: 'Voice', typed: 'Typed', dementia: 'Dementia',
    categoryNeeded: 'Category needed',
    chooseCategory: 'Choose a category',
  },

  status: {
    confirmed: 'Confirmed', pending: 'Needs confirmation', rejected: 'Not correct', upToDate: 'Up to date',
    local: 'On this device', synced: 'Synced', todo: (n: number) => `${n} to do`,
    handoverOpen: (nurse: string) => `Handover waiting for ${nurse} to review`,
  },

  nav: {
    home: 'Home', patients: 'My Patients', patientsLabel: 'My\nPatients', log: 'Central Log', logLabel: 'Central\nLog',
    more: 'More',
    homeAttention: (n: number) => `Home, ${n} ${n === 1 ? 'needs' : 'need'} attention`,
    quickNote: 'Open menu', closeQuickNote: 'Close menu', quickNoteHint: 'Add a note, hand over, or see tab names',
    newNote: 'New note for…', newNoteFor: (name: string) => `New note for ${name}`,
    choosePatient: 'Choose a patient',
    record: 'Record voice', type: 'Type note', handOver: 'Hand over', noPatients: 'No patients are assigned to you yet.',
  },

  home: {
    greeting: (part: PartOfDay, name: string) => `Good ${part}, ${name}`,
    // The first task, said under the greeting.
    startWith: {
      handover: (patient: string, _nurse: string) => `Start with ${patient}’s handover.`,
      request: (patient: string, nurse: string) => `Start with ${nurse}’s request for ${patient}.`,
      flag: (patient: string, _nurse: string) => `Start by checking a note for ${patient}.`,
    },
    needYou: (n: number) => (n === 1 ? 'patient needs you' : 'patients need you'),
    caughtUp: 'All caught up',
    reviewHandover: 'Review handover', passed: (from: string, to: string) => `From ${from} to ${to}`,
    openProfile: 'Open my profile',
    handover: 'Handover to review', returned: 'Your handover was rejected',
    showAll: (n: number) => `Show all ${n}`,
    caughtUpBody: 'No handovers or flags are waiting for you.',
    myPatients: 'My patients', seeAll: 'See all', recent: 'Recent activity',
    noNotes: 'No notes yet this shift. Tap + to add the first one.',
    sync: (local: number, synced: number) => `${notes(local)} saved on this device, ${synced} synced.`,
    offline: 'Offline mode is on.', unreachable: 'Cannot reach the server. This may be out of date.',
    request: (nurse: string) => `${nurse} asked for handover`,
    handoverLabel: (name: string) => `Handover to review, ${name}. Opens timeline.`,
    flagLabel: (name: string, category: string) => `Needs confirmation, ${name}, ${category}.`,
    patientLabel: (name: string, n: number) => `${name}, ${plural(n, 'item', 'items')} to do.`,
  },

  patients: {
    title: 'My Patients',
    likes: 'Likes', showAll: (n: number) => `Show all ${n}`, showLess: 'Show less',
    updated: (time: string, author: string) => `Updated ${time} by ${author}`,
    empty: 'No patients assigned to you yet.', emptyBody: 'A colleague can hand a patient over to you. You can also open one in the Central Log and ask for a handover.',
    noPreferences: 'No confirmed preferences yet.', hint: 'Opens patient details.',
  },

  patient: {
    age: (n: number | null) => (n === null ? '' : `${n} years old`),
    addRoom: 'Add room', changeRoom: (room: string) => `Change room, now ${room}`,
    room: 'Room or bed', roomHelp: 'Write it the way your team says it, for example: Room 12, window bed', saveRoom: 'Save room', roomSaved: 'Room saved',
    tabs: { overview: 'Overview', timeline: 'Timeline', people: 'People', ask: 'Ask' },
    review: 'Review', reviewLabel: (category: string, text: string) => `Review ${category}: ${text}`,
    medical: 'Medical', preferences: 'Preferences', careNeeds: 'Care needs', communication: 'Communication',
    viewSource: 'View source note',
    noMedical: 'No confirmed medical information.', noPreferences: 'No confirmed preferences yet.',
    noCommunication: 'No communication notes yet.',
    from: (name: string) => `Handed over by ${name}`, returnedBy: (name: string) => `${name} rejected your handover`,
    changed: 'What changed since last shift',
    since: (time: string, n: number) => `Since ${time} · ${notes(n)}`,
    allNotes: (n: number) => notes(n),
    seeBelow: 'See all notes below', nothingNew: 'Nothing new since last shift.',
    acknowledge: 'Acknowledge handover', acknowledgeLabel: (name: string) => `Acknowledge handover for ${name}`,
    acknowledged: (name: string, time: string) => `Acknowledged by ${name}, ${time}`,
    acknowledgedToast: 'Handover acknowledged',
    reject: 'Reject handover', rejectLabel: (name: string) => `Reject handover for ${name}`,
    rejectTitle: 'Reject this handover?', keepHandover: 'Go back',
    rejectBody: (patient: string, nurse: string) => `${patient} goes back to ${nurse}, who will see that you rejected it. Tell ${nurse} in person if care is needed now.`,
    rejectedToast: (patient: string, nurse: string) => `${patient} is back with ${nurse}`,
    stillPending: (n: number) => `${plural(n, 'item still needs', 'items still need')} confirmation.`,
    history: 'Handover history',
    historyDone: (time: string, name: string) => `Shift ended ${time} · Acknowledged by ${name}`,
    historyRejected: (time: string, name: string) => `Shift ended ${time} · Rejected by ${name}`,
    historyOpen: (time: string) => `Shift ended ${time} · Not acknowledged`,
    noNotes: (name: string) => `No notes for ${name} yet. Tap + to add one.`,
  },

  handover: {
    title: 'Hand over', action: 'Hand over patients',
    who: 'Who are you handing over?', to: 'Who is taking over?',
    message: 'What should they know first?', messageHint: 'Optional, for example: did not sleep well, check at 10 pm',
    reviewFirst: 'Review the last handover first', pending: (n: number) => `${plural(n, 'item needs', 'items need')} confirmation`,
    effect: (nurse: string, n: number) => `${nurse} will look after ${n === 1 ? 'this patient' : 'these patients'}. You can still read ${n === 1 ? 'the record' : 'their records'}, but not change ${n === 1 ? 'it' : 'them'}.`,
    save: 'Hand over', saveTo: (nurse: string) => `Hand over to ${nurse}`,
    done: (who: string, nurse: string) => `${who} handed over to ${nurse}`, patients: (n: number) => plural(n, 'patient', 'patients'),
    none: 'You have no patients to hand over.',
    ask: 'Ask for handover', askLabel: (patient: string, nurse: string) => `Ask ${nurse} to hand over ${patient}`,
    asked: (nurse: string) => `Asked. Waiting for ${nurse}.`, askedToast: (nurse: string) => `${nurse} will see your request`,
  },

  ask: {
    label: (name: string) => `Ask about ${name}`, hint: 'What does she like to drink?',
    help: 'AI answers from this patient’s notes, in any of our languages. It can be wrong, so check the sources.',
    send: 'Ask', busy: 'Reading the notes…',
    notNo: 'The notes do not answer this. That does not mean the answer is no.',
    unconfirmed: 'This uses information no nurse has confirmed yet.',
    conflict: 'These records disagree', sources: 'Where this comes from',
  },
  aiHandover: {
    period: 'Notes from the last', hours: (n: string) => `${n} hours`, anyone: 'Any assigned nurse', noOne: 'No other nurse is assigned to this patient, so nobody can acknowledge this handover yet. Ask an administrator to assign one.',
    write: 'Write handover with AI', busy: 'Writing the handover…', nothing: 'Nothing was recorded in this period.',
    draftFor: (name: string) => `Draft handover for ${name}`,
    to: (name: string | null) => `For ${name ?? 'any assigned nurse'}`,
    check: 'Written by AI from the notes. Read every line before you hand over.',
    confirm: 'Confirm and hand over', sending: 'Handing over…', again: 'Write a new draft',
    done: (name: string | null) => (name ? `Handover sent to ${name}` : 'Handover sent'),
  },
  sheet: {
    conflict: (text: string, category: string) => `This disagrees with a confirmed fact: “${text}” (${category}). Confirming will replace it.`,
    replace: 'Replace the old fact', saving: 'Saving…',
    title: 'Is this correct?', source: 'Source note', later: 'Decide later',
    confirmed: 'Confirmed', rejected: 'Marked not correct',
  },

  log: {
    title: 'Central Log', search: 'Search name, nurse or note', clear: 'Clear search',
    filters: { all: 'All', notes: 'Notes', activity: 'Activity', mine: 'My Patients', review: 'To review', unsynced: 'Not synced' },
    count: (n: number) => plural(n, 'entry', 'entries'),
    noMatch: (q: string) => `No entries match “${q}”.`,
    nothing: 'Nothing here right now.', showAll: 'Show all', empty: 'No notes or activity yet.',
  },

  more: {
    title: 'More', shift: 'My shift', account: 'Account', sync: 'Sync', offline: 'Offline mode',
    offlineOn: 'New notes stay on this device.', offlineOff: 'Notes sync automatically.',
    synced: (n: number) => `${notes(n)} synced`,
    tools: 'Prototype tools', switchNurse: 'Switch nurse', viewing: (name: string) => `Now viewing as ${name}`,
    audit: 'Audit log', reset: 'Reset synthetic data', resetHint: 'Removes all changes made in this demo.',
    resetTitle: 'Reset synthetic data?', resetBody: 'This removes every note and change made in this demo.',
    resetConfirm: 'Reset data', resetDone: 'Demo data restored',
    version: (v: string) => `Version ${v}`,
  },

  profile: {
    title: 'Profile', assigned: 'People assigned to me', recent: 'My recent notes',
    noPatients: 'No patients assigned to you yet.', noNotes: 'You have not recorded any notes yet.',
  },

  audit: { title: 'Audit log', empty: 'No activity recorded yet.' },

  note: {
    whoFor: 'Who is this note about?', voiceTitle: 'Voice note', typedTitle: 'Typed note', reviewTitle: 'Review note',
    language: 'Note language',
    translate: (language: string) => `Show in ${language}`, hideTranslation: 'Hide translation',
    translateOff: (language: string) => `Translation to ${language} is not connected yet. The note above is the original.`, recording: 'Recording', stop: 'Stop', preparing: 'Preparing transcript…',
    turning: 'Turning your voice into text…',
    micServer: 'Up to 29 seconds. Your voice is sent to be turned into text, and is not kept.',
    micNeeded: 'Allow the microphone to record, or go back and type the note.',
    noSound: 'The microphone gave no sound. Record again, or type the note.',
    sendAgain: 'Try again', typeInstead: 'Type the note',
    fromVoice: 'Check every dose against what you said. AI wrote this from your voice and can mishear a number. Tap the text to correct it before you save.',
    micOff: 'Demo: the microphone is off. Nothing is recorded.',
    micOn: 'Demo: the microphone only moves the waves. Nothing is recorded.',
    placeholder: 'What did you notice?', review: 'Review note',
    characters: (n: number, max: number) => `${n} of ${max} characters`,
    original: 'Original note', recordAgain: 'Record again', says: 'What this note says',
    rules: 'Sorted by simple keyword rules. Check every line.',
    tally: (confirmed: number, pending: number) =>
      `${confirmed} confirmed · ${plural(pending, 'needs', 'need')} checking`,
    save: 'Save note', saving: 'Saving…', aiLater: 'After you save, AI suggests facts from this note. They appear on the patient’s page for you to check.', aiNow: 'AI is reading it. Suggested facts will appear on the patient’s page for you to check.', empty: 'There is no text to save. Type the note or record again.',
    discardTitle: 'Discard this note?', discardBody: 'It has not been saved.', keepEditing: 'Keep editing',
    discard: 'Discard note',
    replaceTitle: 'Replace this text?', replaceBody: 'Your edits will be lost.', keepText: 'Keep text',
    saved: 'Note saved', savedLocal: 'Saved on this device.', savedSynced: 'Saved and synced.',
    needConfirmation: (n: number) => `${plural(n, 'item needs', 'items need')} confirmation.`,
    viewTimeline: 'View timeline', done: 'Done',
  },

  people: {
    heading: 'People and familiar visitors', search: 'Search by name or relationship',
    visitedTo: (purpose: string) => `Came to ${purpose}`,
    prompt: (name: string) => `Remind ${name}`, edit: 'Edit', addPhoto: 'Add a photo',
    play: (name: string) => `Play ${name}’s message`, pause: 'Pause message', playFailed: 'The message could not be played.', add: 'Add visitor',
    promptEnglish: (text: string) => `In English: ${text}`,
    promptFallback: (language: string) => `Only the listed relationships and reasons can be said in ${language} for now, so this stays in English.`,
    promptSource: (name: string, date: string) =>
      `Recorded by ${name}, ${date}. Confirm who the visitor is before you use this card.`,
    empty: 'No visitors recorded yet.',
    emptyBody: (name: string) => `Add a family member or friend so nurses can remind ${name} who they are.`,
    noMatch: (q: string) => `No visitors match “${q}”.`,
    photo: (name: string, relationship: string) => `Photo of ${name}, ${relationship}`,
    noPhoto: (name: string) => `No photo of ${name}`,
  },

  // Only with the server.
  contact: {
    title: 'First contact', none: 'No first contact yet. Ask an administrator to add one.',
    call: (name: string) => `Call ${name}`, callFailed: 'This phone cannot make the call. Dial the number yourself.',
    people: 'Visitors', id: 'An approval means the first contact knows this name. Always check photo ID before you let someone in.',
    empty: 'No visitors recorded yet.', add: 'Add a new visitor',
    status: { not_checked: 'Not checked', waiting: 'Waiting for an answer', approved: 'Approved', refused: 'Not recognised' },
    asked: (name: string) => `${name} was asked by email.`,
    notSent: 'The email was not sent. Call the first contact, or send it again.',
    unsent: 'No email has been confirmed as sent yet. Wait a moment, or call the first contact.',
    maybeSaved: 'The connection was lost. This visitor may already be saved, so check the list before you add them again.',
    expired: 'The link in the email has expired. Call the first contact, or send it again.',
    byEmail: (name: string, time: string) => `${name} answered by email, ${time}`,
    byPhone: (name: string, nurse: string, time: string) => `${name} answered by phone. Recorded by ${nurse}, ${time}`,
    stop: 'The first contact does not know this person. Do not let them in, and tell the person in charge.',
    resend: 'Send email again', resent: 'Email sent', phone: 'Record a phone answer',
    ask: (contact: string, visitor: string) => `Call ${contact}. Do they know ${visitor}?`,
    askHelp: 'Record only what the first contact told you. Your name is saved with the answer, and it cannot be changed.',
    yes: 'Yes, they know them', no: 'No, they do not', recorded: 'Answer recorded',
    formTitle: 'New visitor', formHelp: 'If this person is already approved in the list, you do not need to add them again.',
    willAsk: (name: string) => `${name} will get an email asking whether they know this person.`,
    save: 'Save and ask', saveOnly: 'Save', saving: 'Sending…', sent: 'Saved. The first contact has been asked.', saved: 'Visitor saved',
  },

  visitor: {
    title: 'Add visitor', editTitle: 'Edit visitor', name: 'Name', nameError: 'Enter the visitor’s name.',
    relationship: 'Relationship', relationshipError: 'Enter the relationship.', relationshipOther: 'Enter the relationship',
    relationships: ['Daughter', 'Son', 'Spouse', 'Sibling', 'Friend', 'Other'],
    purpose: 'Why did they come?', purposePrefix: 'They came to…',
    purposeHelp: 'Ask the visitor, then start with an action.',
    purposes: ['spend time together', 'share a meal', 'bring family photographs', 'celebrate a birthday'],
    purposeError: 'Enter why they came.',
    purposeVague: 'This will not help the patient remember. Ask the visitor what they came to do.',
    preview: (name: string) => `${name} will hear this`, previewHelp: 'Read it to the visitor and check it is right.',
    promptLanguage: (name: string) => `Language ${name} will hear`,
    consent: 'Visitor or responsible family member consents to this record, the photo and any voice message',
    consentNeeded: 'Consent is needed before you can save.',
    photo: 'Clear photo of their face', photoHelp: 'Use good light, and fit their whole face in the square. A photo is needed to save.',
    photoSmall: 'This photo is too small to be clear. Take a new one or choose another.',
    takePhoto: 'Take photo', choosePhoto: 'Choose photo', replace: 'Replace', remove: 'Remove',
    cameraDenied: 'Camera access is off. Choose a photo, or turn camera access on in Settings.',
    photoFailed: 'The photo could not be opened. Choose another one.',
    voice: 'Voice message', voiceHelp: 'Optional. Ask them to say who they are and why they came, in the language the patient knows best.',
    record: 'Record message', stop: 'Stop recording', again: 'Record again',
    voiceShort: 'That was too short. Record it again.', voiceFailed: 'The message could not be recorded. Try again.',
    micDenied: 'Microphone access is off. Turn it on in Settings, or save without a message.',
    save: 'Save visitor', saved: 'Visitor saved',
    discardTitle: 'Discard this visitor?', discard: 'Discard visitor',
  },
};

const auditVerb: Record<string, string> = {
  'create note': 'created a note', 'create visitor': 'added a visitor', 'edit proposal': 'changed a category',
  'confirm proposal': 'confirmed a flag', 'reject proposal': 'marked a flag not correct',
  'undo proposal': 'reopened a flag', 'acknowledge handover': 'acknowledged a handover',
  'undo handover': 'undid an acknowledgement', 'sync note': 'synced a note',
  'create handover': 'handed over care', 'withdraw handover': 'took back a handover', 'reject handover': 'rejected a handover', 'create request': 'asked for a handover',
  'edit visitor': 'edited a visitor', 'edit room': 'changed the room',
};

const severalFlags = (action: AuditEntry['action'], n: number) =>
  (action === 'confirm' ? `confirmed ${n} flags` : `marked ${n} flags not correct`);

// `count` above 1 only happens for flags confirmed or rejected together.
export const auditSentence = (e: AuditEntry, actor: string, patient: string, count = 1) =>
  `${actor} ${count > 1 ? severalFlags(e.action, count) : auditVerb[`${e.action} ${e.entity}`] ?? 'made a change'} for ${patient}`;
