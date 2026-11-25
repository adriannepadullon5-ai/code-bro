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
  adminAccent: string;
  actionPrimary: string;
  actionPrimaryHover: string;
  actionPrimaryPressed: string;
  onPrimary: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  rankGold: string;
  rankSilver: string;
  rankBronze: string;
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
  background: '#0A0F1C',
  backgroundElevated: '#1A2640',
  surface: '#131D31',
  surfaceSecondary: '#1A2640',
  surfaceMuted: '#1A2640',
  border: '#2A3A5C',
  borderStrong: '#3B4F7A',
  textPrimary: '#F1F5F9',
  textSecondary: '#A3B1C9',
  textTertiary: '#7585A3',
  textInverse: '#FFFFFF',
  brandPrimary: '#3B82F6',
  brandPrimarySoft: 'rgba(59, 130, 246, 0.15)',
  brandAccent: '#3B82F6',
  brandAccentSoft: 'rgba(59, 130, 246, 0.15)',
  adminAccent: '#3B82F6',
  actionPrimary: '#2563EB',
  actionPrimaryHover: '#1D4ED8',
  actionPrimaryPressed: '#1E40AF',
  onPrimary: '#FFFFFF',
  success: '#34D399',
  successSoft: '#1A2640',
  warning: '#FBBF24',
  warningSoft: '#1A2640',
  danger: '#F87171',
  dangerSoft: '#1A2640',
  rankGold: '#FBBF24',
  rankSilver: '#A8B8D8',
  rankBronze: '#E07A3F',
  info: '#3B82F6',
  infoSoft: 'rgba(59, 130, 246, 0.15)',
  overlay: 'rgba(59, 130, 246, 0.35)',
  skeleton: '#1A2640',
  navBackground: '#131D31',
  navInactive: '#7585A3',
  navActive: '#3B82F6',
  shadow: 'rgba(59, 130, 246, 0.35)',
  code: {
    background: '#0A0F1C',
    header: '#131D31',
    text: '#F1F5F9',
    muted: '#7585A3',
    keyword: '#3B82F6',
    string: '#34D399',
    number: '#F87171',
    comment: '#7585A3',
    function: '#3B82F6',
    type: '#3B82F6',
    operator: '#A3B1C9',
    punctuation: '#7585A3',
  },
};

const darkColors: Palette = {
  background: '#0A0F1C',
  backgroundElevated: '#1A2640',
  surface: '#131D31',
  surfaceSecondary: '#1A2640',
  surfaceMuted: '#1A2640',
  border: '#2A3A5C',
  borderStrong: '#3B4F7A',
  textPrimary: '#F1F5F9',
  textSecondary: '#A3B1C9',
  textTertiary: '#7585A3',
  textInverse: '#FFFFFF',
  brandPrimary: '#3B82F6',
  brandPrimarySoft: 'rgba(59, 130, 246, 0.15)',
  brandAccent: '#3B82F6',
  brandAccentSoft: 'rgba(59, 130, 246, 0.15)',
  adminAccent: '#3B82F6',
  actionPrimary: '#2563EB',
  actionPrimaryHover: '#1D4ED8',
  actionPrimaryPressed: '#1E40AF',
  onPrimary: '#FFFFFF',
  success: '#34D399',
  successSoft: '#1A2640',
  warning: '#FBBF24',
  warningSoft: '#1A2640',
  danger: '#F87171',
  dangerSoft: '#1A2640',
  rankGold: '#FBBF24',
  rankSilver: '#A8B8D8',
  rankBronze: '#E07A3F',
  info: '#3B82F6',
  infoSoft: 'rgba(59, 130, 246, 0.15)',
  overlay: 'rgba(59, 130, 246, 0.35)',
  skeleton: '#1A2640',
  navBackground: '#131D31',
  navInactive: '#7585A3',
  navActive: '#3B82F6',
  shadow: 'rgba(59, 130, 246, 0.35)',
  code: {
    background: '#0A0F1C',
    header: '#131D31',
    text: '#F1F5F9',
    muted: '#7585A3',
    keyword: '#3B82F6',
    string: '#34D399',
    number: '#F87171',
    comment: '#7585A3',
    function: '#3B82F6',
    type: '#3B82F6',
    operator: '#A3B1C9',
    punctuation: '#7585A3',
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
    shadowColor: 'rgba(59, 130, 246, 0.35)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  android: { elevation: 1 },
  default: {},
});
