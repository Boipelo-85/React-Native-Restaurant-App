import { Platform } from 'react-native';

export const typography = {
  body: { fontFamily: 'PoppinsRegular', fontSize: 16, lineHeight: 24 },
  caption: { fontFamily: 'PoppinsRegular', fontSize: 12, lineHeight: 16 },
  heading: { fontFamily: 'PoppinsBold', fontSize: 28, lineHeight: 34, fontWeight: '700' as const },
} as const;

export const Fonts = Platform.select({
  ios: {
    sans: 'PoppinsRegular',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'PoppinsRegular',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'PoppinsRegular',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});
