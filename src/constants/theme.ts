// Colors, fonts and spacing for light and dark mode. Text and surface pairs meet
// WCAG AA contrast (checked in theme.test.ts).

import '@/global.css';

import { Platform } from 'react-native';

// The look is a page of study notes: paper, ink, one blue pen and a yellow
// highlighter. The pen is for what you chose, reached or can tap. The
// highlighter marks the one thing to do next, so it appears once on a screen.
export const Colors = {
  light: {
    text: '#161A22',
    background: '#F4F5F7',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#E3E6EC',
    textSecondary: '#565F6E',
    accent: '#FFD43B',
    onAccent: '#1C1700',
    accentSurface: '#FFF4C7',
    pen: '#2947B5',
    onPen: '#FFFFFF',
    penSurface: '#E3E9FF',
    border: '#D6DAE2',
    success: '#15703A',
    successSurface: '#E0F5E7',
    danger: '#B42318',
    dangerSurface: '#FDE7E5',
  },
  dark: {
    text: '#F1F3F7',
    background: '#0F1218',
    backgroundElement: '#1A1F28',
    backgroundSelected: '#2A313D',
    textSecondary: '#A7B0BF',
    accent: '#FFD43B',
    onAccent: '#1C1700',
    accentSurface: '#332C0E',
    pen: '#A3B8FF',
    onPen: '#0E1430',
    penSurface: '#222C4D',
    border: '#343C4A',
    success: '#5BD68A',
    successSurface: '#12301E',
    danger: '#FF8F85',
    dangerSurface: '#3D1714',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  /** Between the parts of a page. */
  gap: 12,
  three: 16,
  /** Page margin. */
  gutter: 20,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 74, android: 80 }) ?? 0;
export const MaxContentWidth = 800;

/** Corners of cards, buttons and inputs. */
export const Radius = 14;

/** Smallest comfortable touch target, in points. */
export const MinTouch = 44;
