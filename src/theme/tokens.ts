export const color = {
  bg: '#FFFFFF', wash: '#FAF8F7', surface: '#FFFFFF', border: '#E8E4E1',
  ink: '#1F2430', muted: '#5B6475',
  brand50: '#FFF1E6', brand200: '#FFD3AD', brand500: '#FF7A00',
  brand600: '#F06E00', brand700: '#B84700',
  slate600: '#4A5670', slate700: '#3B455B', onDark: '#FFFFFF',
  imageEdge: 'rgba(0,0,0,0.1)',
  confirmed: '#0F7A5A', confirmedBg: '#E3F6EF',
  pending: '#8A5300', pendingBg: '#FFF4D6',
  critical: '#B42318', criticalBg: '#FDECEA',
  info: '#1D5FA8', infoBg: '#E8F1FB',
  care: '#6B3FA0', careBg: '#F2EBFA',
  navBg: '#17181C', navTile: '#2A2C33', navPressed: '#3A3D46', navText: '#A9AFBC', navActive: '#FFFFFF',
} as const;

export const shadow = {
  card: '0 4px 16px rgba(31,36,48,0.06)',
  nav: '0 8px 24px rgba(31,36,48,0.24)',
} as const; // use with the boxShadow style

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radius = { sm: 12, md: 16, lg: 24, pill: 999 } as const;
export const tap = { min: 48, primary: 56 } as const;

export const type = {
  display: { fontFamily: 'NotoSans_700Bold', fontSize: 32, lineHeight: 40 },
  title: { fontFamily: 'NotoSans_700Bold', fontSize: 24, lineHeight: 32 },
  heading: { fontFamily: 'NotoSans_600SemiBold', fontSize: 18, lineHeight: 26 },
  body: { fontFamily: 'NotoSans_400Regular', fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: 'NotoSans_600SemiBold', fontSize: 16, lineHeight: 24 },
  caption: { fontFamily: 'NotoSans_500Medium', fontSize: 13, lineHeight: 18 },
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
  tab: { fontFamily: 'NotoSans_600SemiBold', fontSize: 13, lineHeight: 16 },
  badge: { fontFamily: 'NotoSans_700Bold', fontSize: 13, lineHeight: 16 },
  heading: { fontFamily: 'NotoSans_700Bold', fontSize: 18, lineHeight: 24 },
  name: { fontFamily: 'NotoSans_600SemiBold', fontSize: 14, lineHeight: 20 },
  bed: { fontFamily: 'NotoSans_400Regular', fontSize: 13, lineHeight: 18 },
  tile: { fontFamily: 'NotoSans_600SemiBold', fontSize: 16, lineHeight: 22 },
} as const;

export const scrimOpacity = 0.48;

export const heroGradient = {
  // Pure orange into white. The steps follow an ease curve, so no edge is visible.
  colors: ['#FF7A00', '#FF7F0A', '#FF8F28', '#FFA751', '#FFC58A', '#FFE0C2', '#FFF4E9', '#FFFFFF'],
  locations: [0, 0.16, 0.32, 0.47, 0.62, 0.77, 0.9, 1],
} as const;
