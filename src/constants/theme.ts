// Colors, fonts and spacing for light and dark mode. Text and surface pairs meet
// WCAG AA contrast (checked in theme.test.ts).

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
    accent: '#F97316',
    onAccent: '#1F0A00',
    // The accent is too light to read as text on white, so text has its own.
    accentText: '#B93C0A',
    border: '#D5D7DD',
    success: '#15703A',
    successSurface: '#E0F5E7',
    danger: '#B42318',
    dangerSurface: '#FDE7E5',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
    accent: '#F97316',
    onAccent: '#1F0A00',
    accentText: '#FB923C',
    border: '#3A3D43',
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
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;

/** Smallest comfortable touch target, in points. */
export const MinTouch = 44;
