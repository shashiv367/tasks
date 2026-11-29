import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#1C1917', // Warm dark gray for softer text contrast
    background: '#FAFAF9', // Natural warm off-white
    backgroundElement: '#F5F5F4', // Subtle element background
    backgroundSelected: '#E7E5E4', // Slightly darker for selection
    textSecondary: '#57534E', // Muted text for secondary info
  },
  dark: {
    text: '#FAFAF9', // Warm off-white for dark mode text
    background: '#1C1917', // Deep natural stone background
    backgroundElement: '#292524', // Slightly lighter for elements
    backgroundSelected: '#44403C', // Distinct selection color
    textSecondary: '#A8A29E', // Muted secondary text
  },
} as const satisfies Record<'light' | 'dark', Record<string, `#${string}`>>;

export type ThemeMode = keyof typeof Colors;
export type ThemeColor = keyof typeof Colors.light;
export type ColorPalette = (typeof Colors)[ThemeMode];

const FONT_FAMILIES = {
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  android: {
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
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
} as const;

export const Fonts = Platform.select(FONT_FAMILIES) ?? FONT_FAMILIES.default;

export type FontFamily = keyof typeof Fonts;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export type SpacingToken = keyof typeof Spacing;

export const Layout = {
  bottomTabInset: Platform.select({ ios: 50, android: 80, default: 0 }),
  maxContentWidth: 800,
} as const;

// Keep named exports for backwards compatibility
export const BottomTabInset = Layout.bottomTabInset;
export const MaxContentWidth = Layout.maxContentWidth;
