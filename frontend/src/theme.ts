import { Platform } from 'react-native';

export const colors = {
  bg: '#FAF8F3',
  bgElevated: '#FFFFFF',
  bgSecondary: '#F3EEE5',
  bgTertiary: '#E9E2D4',
  bgInverse: '#1C1B18',
  onInverse: '#FAF8F3',
  text: '#1C1B18',
  textSecondary: '#7A736A',
  textTertiary: '#A69E92',
  border: '#EDE7DB',
  borderStrong: '#DCD3C2',
  accent: '#C87A5C',
  accentSoft: '#F1DFD3',
  accentDeep: '#A65E42',
  sage: '#7A8B6F',
  sageSoft: '#DDE5D6',
  success: '#7A8B6F',
  error: '#B4483A',
  warning: '#D69B3E',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  xxxxl: 48,
};

export const radii = {
  sm: 10,
  button: 14,
  card: 20,
  cardLg: 24,
  sheet: 28,
  pill: 999,
};

export const type = {
  h1: 34,
  h2: 28,
  h3: 22,
  body: 17,
  bodySm: 15,
  caption: 13,
};

export const fonts = {
  serif: 'Fraunces',
  serifBold: 'Fraunces-Bold',
  serifSemi: 'Fraunces-SemiBold',
  sans: 'Jost',
  sansMedium: 'Jost-Medium',
  sansSemi: 'Jost-SemiBold',
  sansBold: 'Jost-Bold',
};

export const shadows = {
  card: Platform.select({
    ios: {
      shadowColor: '#1C1B18',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 12,
    },
    android: { elevation: 2 },
    default: {},
  }),
  cardLg: Platform.select({
    ios: {
      shadowColor: '#1C1B18',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.08,
      shadowRadius: 20,
    },
    android: { elevation: 4 },
    default: {},
  }),
  soft: Platform.select({
    ios: {
      shadowColor: '#1C1B18',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.03,
      shadowRadius: 6,
    },
    android: { elevation: 1 },
    default: {},
  }),
} as const;

export const APP_NAME = 'Fitro';
