import { Platform, type TextStyle } from 'react-native';

export type ColorScheme = 'light' | 'dark';

export type CodeColors = {
  background: string;
  header: string;
  text: string;
  muted: string;
  keyword: string;
  string: string;
  number: string;
  comment: string;
  function: string;
  type: string;
  operator: string;
  punctuation: string;
};

export type Palette = {
  background: string;
  backgroundElevated: string;
  surface: string;
  surfaceSecondary: string;
  surfaceMuted: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  textInverse: string;
  brandPrimary: string;
  brandPrimarySoft: string;
  brandAccent: string;
  brandAccentSoft: string;
  actionPrimary: string;
  actionPrimaryPressed: string;
  onPrimary: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  overlay: string;
  skeleton: string;
  navBackground: string;
  navInactive: string;
  navActive: string;
  shadow: string;
  code: CodeColors;
};

/**
 * Values transcribed from the Figma file "CODEBRO - COMPLETE DESIGN".
 * Extra semantic colors (success/warning/danger, code surfaces) are derived
 * from the same palette and documented in DECISIONS.md.
 */
const lightColors: Palette = {
  background: '#F8FAFC',
  backgroundElevated: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceSecondary: '#F1F5F9',
  surfaceMuted: '#F8FAFC',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  textPrimary: '#1E293B',
  textSecondary: '#64748B',
  textTertiary: '#94A3B8',
  textInverse: '#FFFFFF',
  brandPrimary: '#2563EB',
  brandPrimarySoft: '#DBEAFE',
  brandAccent: '#0E7490',
  brandAccentSoft: '#CFFAFE',
  actionPrimary: '#2563EB',
  actionPrimaryPressed: '#1D4ED8',
  onPrimary: '#FFFFFF',
  success: '#15803D',
  successSoft: '#DCFCE7',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  info: '#0E7490',
  infoSoft: '#CFFAFE',
  overlay: 'rgba(15, 23, 42, 0.45)',
  skeleton: '#E2E8F0',
  navBackground: '#FFFFFF',
  navInactive: '#64748B',
  navActive: '#2563EB',
  shadow: 'rgba(15, 23, 42, 0.08)',
  code: {
    background: '#0F172A',
    header: '#1E293B',
    text: '#E2E8F0',
    muted: '#94A3B8',
    keyword: '#93C5FD',
    string: '#86EFAC',
    number: '#FCA5A5',
    comment: '#64748B',
    function: '#67E8F9',
    type: '#C4B5FD',
    operator: '#CBD5E1',
    punctuation: '#94A3B8',
  },
};

const darkColors: Palette = {
  background: '#0B1120',
  backgroundElevated: '#151F32',
  surface: '#151F32',
  surfaceSecondary: '#1E293B',
  surfaceMuted: '#0F172A',
  border: '#334155',
  borderStrong: '#475569',
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  textTertiary: '#64748B',
  textInverse: '#0B1120',
  brandPrimary: '#3B82F6',
  brandPrimarySoft: '#172554',
  brandAccent: '#22D3EE',
  brandAccentSoft: '#164E63',
  actionPrimary: '#2563EB',
  actionPrimaryPressed: '#1D4ED8',
  onPrimary: '#FFFFFF',
  success: '#4ADE80',
  successSoft: '#14532D',
  warning: '#FBBF24',
  warningSoft: '#78350F',
  danger: '#F87171',
  dangerSoft: '#7F1D1D',
  info: '#22D3EE',
  infoSoft: '#164E63',
  overlay: 'rgba(2, 6, 23, 0.65)',
  skeleton: '#1E293B',
  navBackground: '#151F32',
  navInactive: '#94A3B8',
  navActive: '#3B82F6',
  shadow: 'rgba(0, 0, 0, 0.35)',
  code: {
    background: '#0B1120',
    header: '#151F32',
    text: '#E2E8F0',
    muted: '#94A3B8',
    keyword: '#93C5FD',
    string: '#86EFAC',
    number: '#FCA5A5',
    comment: '#64748B',
    function: '#67E8F9',
    type: '#C4B5FD',
    operator: '#CBD5E1',
    punctuation: '#94A3B8',
  },
};

export const palettes: Record<ColorScheme, Palette> = {
  light: lightColors,
  dark: darkColors,
};

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  monoRegular: 'RobotoMono_400Regular',
  monoMedium: 'RobotoMono_500Medium',
  monoBold: 'RobotoMono_700Bold',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 48,
} as const;

export const radii = {
  xs: 8,
  sm: 10,
  md: 12,
  lg: 14,
  xl: 16,
  '2xl': 18,
  '3xl': 24,
  pill: 100,
  full: 999,
} as const;

export const sizes = {
  screenPadding: 24,
  headerHeight: 64,
  headerPadding: 20,
  iconButton: 44,
  icon: 22,
  button: 52,
  buttonSmall: 40,
  input: 52,
  tabBar: 58,
  tabIcon: 21,
  progressTrack: 5,
  avatar: 44,
  avatarLarge: 64,
} as const;

export const typography = {
  display: {
    fontFamily: fonts.bold,
    fontSize: 36,
    lineHeight: 46,
    letterSpacing: -0.5,
  },
  h1: {
    fontFamily: fonts.bold,
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.3,
  },
  h2: {
    fontFamily: fonts.bold,
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: -0.2,
  },
  h3: {
    fontFamily: fonts.semibold,
    fontSize: 21,
    lineHeight: 29,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: 17,
    lineHeight: 24,
  },
  subtitle: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    lineHeight: 22,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  bodyMedium: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 21,
  },
  bodySmall: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  bodySmallMedium: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 19,
  },
  caption: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  captionMedium: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 17,
  },
  label: {
    fontFamily: fonts.monoMedium,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 0.6,
  },
  micro: {
    fontFamily: fonts.regular,
    fontSize: 10,
    lineHeight: 14,
  },
  button: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    lineHeight: 20,
  },
  mono: {
    fontFamily: fonts.monoBold,
    fontSize: 24,
    lineHeight: 32,
  },
  monoMd: {
    fontFamily: fonts.monoMedium,
    fontSize: 13,
    lineHeight: 20,
  },
  monoSm: {
    fontFamily: fonts.monoRegular,
    fontSize: 12,
    lineHeight: 18,
  },
  monoXs: {
    fontFamily: fonts.monoRegular,
    fontSize: 11,
    lineHeight: 16,
  },
} satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;

export const cardShadow = Platform.select({
  ios: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  android: { elevation: 1 },
  default: {},
});
