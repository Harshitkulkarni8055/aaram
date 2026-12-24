import type { AuditEntry, Category, Language } from '@/data/types';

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

export const copy = {
  banner: 'Prototype — synthetic data only. Not for clinical use.',
  sampleTranscript: 'Sample transcript — voice recognition is not connected yet.',
  dosing: 'Check the prescription or chart for dosing.',
  recordedBy: (author: string, date: string) => `As recorded by ${author} on ${date}`,
  confirmedBy: (name: string, date: string) => `Confirmed by ${name} on ${date}`,
  restricted: 'Details restricted: assigned nurses only',
  photoNotice: 'Photos are for reminding the patient. Not used for identification.',
  notFound: 'This record is no longer available.',
  goHome: 'Go to Home',

  common: {
    back: 'Back', close: 'Close', cancel: 'Cancel', undo: 'Undo', confirm: 'Confirm', notCorrect: 'Not correct',
    voice: 'Voice', typed: 'Typed', dementia: 'Dementia',
    bed: (bed: string) => `Bed ${bed}`,
    categoryNeeded: 'Category needed',
    chooseCategory: 'Choose a category',
  },

  status: {
    confirmed: 'Confirmed', pending: 'Needs confirmation', rejected: 'Not correct', upToDate: 'Up to date',
    local: 'On this device', synced: 'Synced', todo: (n: number) => `${n} to do`,
    handoverOpen: 'Handover not acknowledged',
  },

  nav: {
    home: 'Home', patients: 'My Patients', patientsLabel: 'My\nPatients', log: 'Central Log', logLabel: 'Central\nLog',
    more: 'More',
    homeAttention: (n: number) => `Home, ${n} ${n === 1 ? 'needs' : 'need'} attention`,
    quickNote: 'Quick Note', closeQuickNote: 'Close Quick Note', quickNoteHint: 'Record or type a note',
    newNote: 'New note for…', newNoteFor: (name: string) => `New note for ${name}`,
    choosePatient: 'Choose a patient', chooseFirst: 'Choose a patient first',
    record: 'Record voice', type: 'Type note', noPatients: 'No patients are assigned to you yet.',
    patientLabel: (name: string, bed: string) => `${name}, ${bed}`,
  },

  home: {
    greeting: (hour: number, name: string) =>
      `Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${name}`,
    summary: (patients: number, attention: number) =>
      `${plural(patients, 'patient', 'patients')} · ${attention === 0 ? 'All caught up' : plural(attention, 'needs attention', 'need attention')}`,
    openProfile: 'Open my profile',
    attention: 'Needs attention', handover: 'Handover to review',
    showAll: (n: number) => `Show all ${n}`,
    caughtUp: 'All caught up', caughtUpBody: 'No handovers or flags are waiting for you.',
    myPatients: 'My patients', seeAll: 'See all', recent: 'Recent activity',
    noNotes: 'No notes yet this shift. Tap + to add the first one.',
    sync: (local: number, synced: number) => `${notes(local)} saved on this device, ${synced} synced.`,
    offline: 'Offline mode is on.',
    handoverLabel: (name: string, bed: string) => `Handover to review, ${name}, ${bed}. Opens timeline.`,
    flagLabel: (name: string, category: string) => `Needs confirmation, ${name}, ${category}.`,
    patientLabel: (name: string, bed: string, n: number) => `${name}, ${bed}, ${plural(n, 'item', 'items')} to do.`,
  },

  patients: {
    title: 'My Patients', assigned: (n: number) => `${n} assigned to you`,
    updated: (time: string, author: string) => `Updated ${time} by ${author}`,
    empty: 'No patients assigned to you yet.', emptyBody: 'Switch nurse in More to see another list.',
    noPreferences: 'No confirmed preferences yet.', hint: 'Opens patient details.',
  },

  patient: {
    age: (n: number) => `Age ${n}`,
    tabs: { overview: 'Overview', timeline: 'Timeline', people: 'People' },
    review: 'Review', reviewLabel: (category: string, text: string) => `Review ${category}: ${text}`,
    medical: 'Medical', preferences: 'Preferences', careNeeds: 'Care needs', communication: 'Communication',
    viewSource: 'View source note',
    noMedical: 'No confirmed medical information.', noPreferences: 'No confirmed preferences yet.',
    noCommunication: 'No communication notes yet.',
    changed: 'What changed since last shift',
    since: (time: string, n: number) => `Since ${time} · ${notes(n)}`,
    allNotes: (n: number) => notes(n),
    seeBelow: 'See all notes below', nothingNew: 'Nothing new since last shift.',
    acknowledge: 'Acknowledge handover', acknowledgeLabel: (name: string) => `Acknowledge handover for ${name}`,
    acknowledged: (name: string, time: string) => `Acknowledged by ${name}, ${time}`,
    acknowledgedToast: 'Handover acknowledged',
    stillPending: (n: number) => `${plural(n, 'item still needs', 'items still need')} confirmation.`,
    history: 'Handover history',
    historyDone: (time: string, name: string) => `Shift ended ${time} · Acknowledged by ${name}`,
    historyOpen: (time: string) => `Shift ended ${time} · Not acknowledged`,
    noNotes: (name: string) => `No notes for ${name} yet. Tap + to add one.`,
  },

  sheet: {
    title: 'Is this correct?', source: 'Source note', later: 'Decide later',
    confirmed: 'Confirmed', rejected: 'Marked not correct',
  },

  log: {
    title: 'Central Log', search: 'Search bed, name or note', clear: 'Clear search',
    filters: { all: 'All', mine: 'My Patients', review: 'To review', unsynced: 'Not synced' },
    count: (n: number) => plural(n, 'entry', 'entries'),
    noMatch: (q: string) => `No entries match “${q}”.`,
    nothing: 'Nothing here right now.', showAll: 'Show all', empty: 'No notes have been recorded yet.',
    restrictedLabel: (bed: string, author: string, time: string) =>
      `${bed}, note by ${author}, ${time}. Details restricted to assigned nurses.`,
  },

  more: {
    title: 'More', sync: 'Sync', offline: 'Offline mode',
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
    language: 'Note language', recording: 'Recording', stop: 'Stop', preparing: 'Preparing transcript…',
    micOff: 'Demo: the microphone is off. Nothing is recorded.',
    placeholder: 'What did you notice?', review: 'Review note',
    characters: (n: number, max: number) => `${n} of ${max} characters`,
    original: 'Original note', recordAgain: 'Record again', says: 'What this note says',
    rules: 'Sorted by simple keyword rules. Check every line.',
    tally: (confirmed: number, pending: number) =>
      `${confirmed} confirmed · ${plural(pending, 'needs', 'need')} checking`,
    save: 'Save note', empty: 'There is no text to save. Type the note or record again.',
    discardTitle: 'Discard this note?', discardBody: 'It has not been saved.', keepEditing: 'Keep editing',
    discard: 'Discard note',
    replaceTitle: 'Replace this text?', replaceBody: 'Your edits will be lost.', keepText: 'Keep text',
    saved: 'Note saved', savedLocal: 'Saved on this device.', savedSynced: 'Saved and synced.',
    needConfirmation: (n: number) => `${plural(n, 'item needs', 'items need')} confirmation.`,
    viewTimeline: 'View timeline', done: 'Done',
  },

  people: {
    heading: 'People and familiar visitors', search: 'Search by name or relationship',
    visitedTo: (purpose: string) => `They visited to ${purpose}`,
    prompt: 'Show nurse prompt', add: 'Add visitor',
    promptText: (name: string, relationship: string, purpose: string) =>
      `This is ${name}, ${relationship.toLowerCase()}. They visited to ${purpose}.`,
    promptSource: (name: string, date: string) =>
      `Recorded by ${name}, ${date}. Confirm who the visitor is before you use this card.`,
    empty: 'No visitors recorded yet.',
    emptyBody: (name: string) => `Add a family member or friend so nurses can remind ${name} who they are.`,
    noMatch: (q: string) => `No visitors match “${q}”.`,
    photo: (name: string, relationship: string) => `Photo of ${name}, ${relationship}`,
    noPhoto: (name: string) => `No photo of ${name}`,
  },

  visitor: {
    title: 'Add visitor', name: 'Name', nameError: 'Enter the visitor’s name.',
    relationship: 'Relationship', relationshipError: 'Enter the relationship.', relationshipOther: 'Enter the relationship',
    relationships: ['Daughter', 'Son', 'Spouse', 'Sibling', 'Friend', 'Other'],
    purpose: 'Purpose of visit', purposePrefix: 'They visited to…',
    purposeHelp: 'Start with an action, for example: bring family photographs',
    purposeError: 'Enter the purpose of the visit.',
    consent: 'Visitor or responsible family member consents to this record',
    consentNeeded: 'Consent is needed before you can save.',
    photo: 'Photo', takePhoto: 'Take photo', choosePhoto: 'Choose photo', replace: 'Replace', remove: 'Remove',
    cameraDenied: 'Camera access is off. You can choose a photo or save without one.',
    photoFailed: 'The photo could not be opened. Choose another one.',
    save: 'Save visitor', saved: 'Visitor saved',
    discardTitle: 'Discard this visitor?', discard: 'Discard visitor',
  },
};

const auditVerb: Record<string, string> = {
  'create note': 'created a note', 'create visitor': 'added a visitor', 'edit proposal': 'changed a category',
  'confirm proposal': 'confirmed a flag', 'reject proposal': 'marked a flag not correct',
  'undo proposal': 'reopened a flag', 'acknowledge handover': 'acknowledged a handover',
  'undo handover': 'undid an acknowledgement', 'sync note': 'synced a note',
};

export const auditSentence = (e: AuditEntry, actor: string) =>
  `${actor} ${auditVerb[`${e.action} ${e.entity}`] ?? 'made a change'} for bed ${e.detail}`;
