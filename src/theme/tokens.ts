// 60-30-10. 60: cream page and white cards. 30: deep green. 10: amber, only for what needs the nurse and the + button.
// Red sits outside the split: it is for allergies, errors and other danger.
export const color = {
  bg: '#F6F4EE', surface: '#FFFFFF', wash: '#EDEAE1', border: '#E3DFD4', field: '#7F877F',
  ink: '#1C2622', muted: '#56625C', onDark: '#FFFFFF',
  primary: '#1F4D3F', primaryPressed: '#163A2F', soft: '#E6EDE8', watermark: '#D3E0D8',
  accent: '#F2B84B', accentPressed: '#E0A233', highlight: '#F9E3B4',
  imageEdge: 'rgba(0,0,0,0.1)',
  confirmed: '#1F6B4F', confirmedBg: '#E6EDE8',
  pending: '#7A5200', pendingBg: '#FBF0D6',
  critical: '#B42318', criticalBg: '#FDECEA',
  info: '#1F4D3F', infoBg: '#E6EDE8',
  ring: 'rgba(255,255,255,0.07)', halo: 'rgba(255,255,255,0.025)', moonShade: '#1C473A', // header decoration only
  navBg: '#14332A', navTile: '#24493D', navPressed: '#31594B', navText: '#A9C2B8', navActive: '#FFFFFF',
} as const;

// Muted tints for people without a photo. Text on each is at least 7:1.
export const avatarTints = [
  { bg: '#D3E4DA', fg: '#1F4D3F' }, { bg: '#F6DFB1', fg: '#573C00' }, { bg: '#EBD3C6', fg: '#64331C' }, { bg: '#DDE0BE', fg: '#3F4413' },
] as const;

export const shadow = {
  card: '0 1px 2px rgba(20,51,42,0.06), 0 8px 24px rgba(20,51,42,0.08)',
  ticket: '0 2px 4px rgba(20,51,42,0.10), 0 16px 32px rgba(20,51,42,0.18)',
  nav: '0 8px 24px rgba(31,36,48,0.24)',
} as const; // use with the boxShadow style

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radius = { sm: 12, md: 16, lg: 24, curve: 32, pill: 999 } as const;
export const tap = { min: 48, primary: 56 } as const;

export const type = {
  hero: { fontFamily: 'Barlow_800ExtraBold', fontSize: 120, lineHeight: 120 }, // one number, on Home only
  lead: { fontFamily: 'Barlow_400Regular', fontSize: 28, lineHeight: 36 },
  display: { fontFamily: 'Barlow_800ExtraBold', fontSize: 34, lineHeight: 40 },
  title: { fontFamily: 'Barlow_800ExtraBold', fontSize: 26, lineHeight: 32 },
  section: { fontFamily: 'Barlow_800ExtraBold', fontSize: 22, lineHeight: 28 },
  heading: { fontFamily: 'Barlow_600SemiBold', fontSize: 18, lineHeight: 26 },
  body: { fontFamily: 'Barlow_400Regular', fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: 'Barlow_600SemiBold', fontSize: 16, lineHeight: 24 },
  caption: { fontFamily: 'Barlow_500Medium', fontSize: 13, lineHeight: 18 },
} as const;

// Note text by script. Hindi and Telugu need taller lines so vowel signs are not clipped.
export const noteType = {
  'en-IN': { regular: type.body, strong: type.bodyStrong },
  'hi-IN': {
    regular: { fontFamily: 'NotoSansDevanagari_400Regular', fontSize: 17, lineHeight: 30, letterSpacing: 0 },
    strong: { fontFamily: 'NotoSansDevanagari_600SemiBold', fontSize: 17, lineHeight: 30, letterSpacing: 0 },
  },
  'te-IN': {
    regular: { fontFamily: 'NotoSansTelugu_400Regular', fontSize: 17, lineHeight: 30, letterSpacing: 0 },
    strong: { fontFamily: 'NotoSansTelugu_600SemiBold', fontSize: 17, lineHeight: 30, letterSpacing: 0 },
  },
} as const;

// Sizes used only by the navigation bar and its panel.
export const navType = {
  tab: { fontFamily: 'Barlow_600SemiBold', fontSize: 13, lineHeight: 16 },
  badge: { fontFamily: 'Barlow_700Bold', fontSize: 13, lineHeight: 16 },
  heading: { fontFamily: 'Barlow_700Bold', fontSize: 18, lineHeight: 24 },
  name: { fontFamily: 'Barlow_600SemiBold', fontSize: 14, lineHeight: 20 },
  bed: { fontFamily: 'Barlow_400Regular', fontSize: 13, lineHeight: 18 },
  tile: { fontFamily: 'Barlow_600SemiBold', fontSize: 16, lineHeight: 22 },
} as const;

export const scrimOpacity = 0.48;

export const headerMaxScale = 1.3; // the header is pinned, so very large text must not fill the screen
