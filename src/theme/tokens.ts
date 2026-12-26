// Light orange page, strong orange headers and highlights, white cards, black text, buttons and bar.
// Text on orange is always `onBrand` (black), never white.
// Red sits outside the palette: it is for allergies, errors and other danger, and never on orange.
export const color = {
  bg: '#FFE3C8', brand: '#FF7A00', brandSoft: '#FF9A40',
  surface: '#FFFFFF', wash: '#F4F1EE', border: '#F0D8C2', field: '#857F79',
  ink: '#171412', muted: '#5A4F46', onDark: '#FFFFFF', onBrand: '#171412',
  primary: '#171412', primaryPressed: '#3A342F', soft: '#FFF1E6', watermark: '#FFDFC4',
  accent: '#FF7A00', accentPressed: '#E56A00', highlight: '#FFBE85',
  like: '#FB542B', avoid: '#6D6C6C', // the heart and block icons, everywhere they appear
  imageEdge: 'rgba(0,0,0,0.1)',
  confirmed: '#171412', confirmedBg: '#F4F1EE',
  pending: '#7A2F00', pendingBg: '#FFD0A3',
  critical: '#B42318', criticalBg: '#FDECEA',
  info: '#171412', infoBg: '#FFF1E6',
  ring: 'rgba(255,255,255,0.2)', halo: 'rgba(255,255,255,0.06)', moonShade: '#FF8614', // header decoration only
  navBg: '#171412', navTile: '#302B27', navPressed: '#453E38', navText: '#BDB5AD', navActive: '#FFFFFF',
} as const;

// Tints for people without a photo. Text on each is at least 7:1.
export const avatarTints = [
  { bg: '#FFD0A3', fg: '#5A2600' }, { bg: '#E9E4DF', fg: '#2B2622' }, { bg: '#2F2925', fg: '#FFC79A' }, { bg: '#7A2F00', fg: '#FFE3C8' },
] as const;

export const shadow = {
  card: '0 1px 2px rgba(90,35,0,0.06), 0 8px 24px rgba(90,35,0,0.08)',
  ticket: '0 2px 4px rgba(90,35,0,0.08), 0 16px 32px rgba(90,35,0,0.16)',
  header: '0 4px 20px rgba(90,35,0,0.12)',
  nav: '0 8px 24px rgba(23,20,18,0.32)',
} as const; // use with the boxShadow style

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radius = { sm: 12, md: 16, lg: 24, curve: 20, pill: 999 } as const;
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
