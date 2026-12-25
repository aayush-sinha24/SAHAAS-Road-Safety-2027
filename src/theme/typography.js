import { Platform } from 'react-native';

/**
 * SAHAAS — Field Operations Typography System
 *
 * Uses native platform sans-serif (Roboto on Android, SF Pro on iOS) with strictly
 * controlled weights (400 / 500 / 600 / 700 — zero 800/900 weights), sentence-case
 * rhythm, and full OS font-scaling compatibility under React Native 0.88 Fabric.
 *
 * Monospace is reserved for SHA-256 hashes and technical reference identifiers.
 */

const MONO = Platform.select({ android: 'monospace', ios: 'Menlo', default: 'monospace' });

export const fontFamilies = {
  regular: undefined,
  medium: undefined,
  semibold: undefined,
  bold: undefined,
  mono: MONO,
};

export const typography = {
  brand: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  screenTitle: {
    fontSize: 26,
    lineHeight: 34,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  headerTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '600',
  },
  sectionHeading: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  subsection: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  cardTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400',
  },
  bodyMedium: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
  },
  formLabel: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  button: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
  },
  supporting: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
  },
  meta: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  status: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
  tabular: Platform.OS === 'ios' ? { fontVariant: ['tabular-nums'] } : {},
  mono: {
    fontFamily: MONO,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '400',
  },
  monoStrong: {
    fontFamily: MONO,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
};

export default typography;
