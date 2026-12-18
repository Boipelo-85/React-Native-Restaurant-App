import { Platform } from 'react-native';

export const typography = {
  body: { fontFamily: 'RobotoCondensedRegular', fontSize: 16, lineHeight: 24 },
  caption: { fontFamily: 'RobotoCondensedRegular', fontSize: 12, lineHeight: 16 },
  heading: { fontFamily: 'RobotoCondensedBold', fontSize: 28, lineHeight: 34, fontWeight: '700' as const },
} as const;

export const Fonts = Platform.select({
  ios: {
    sans: 'RobotoCondensedRegular',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'RobotoCondensedRegular',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'RobotoCondensedRegular',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});
