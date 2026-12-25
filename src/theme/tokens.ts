export const color = {
  bg: '#FBFAF5', wash: '#F6F3EE', surface: '#FFFFFF', border: '#D8BCAB', disabled: '#EDE5DE',
  ink: '#1D1816', muted: '#6D6C6C',
  brand50: '#F9EDE6', brand200: '#F3DDBC', brand500: '#FB542B',
  brand600: '#FF714E', brand700: '#784326',
  solid: '#6D6C6C', solidPressed: '#575554', onDark: '#FFFFFF',
  imageEdge: 'rgba(0,0,0,0.1)',
  confirmed: '#0F7A5A', confirmedBg: '#E3F6EF',
  pending: '#8A5300', pendingBg: '#FFF4D6',
  critical: '#B11538', criticalBg: '#FCECEC',
  info: '#1D5FA8', infoBg: '#E8F1FB',
  like: '#FB542B', avoid: '#6D6C6C', // the heart and block icons, everywhere they appear
  care: '#6B3FA0', careBg: '#F2EBFA',
  navBg: '#1B1816', navTile: '#302B29', navPressed: '#413C39', navText: '#B4AEA9', navActive: '#FFFFFF',
} as const;

export const shadow = {
  card: '0 4px 16px rgba(29,24,22,0.06)',
  nav: '0 8px 24px rgba(29,24,22,0.24)',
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

export const heroGradient = {
  // The accent into the page background. The steps follow an ease curve, so no edge is visible.
  colors: ['#FB542B', '#FC5D36', '#FF7452', '#FF9073', '#FFB49E', '#FFD6C7', '#FEEDE5', '#FBFAF5'],
  locations: [0, 0.16, 0.32, 0.47, 0.62, 0.77, 0.9, 1],
} as const;
