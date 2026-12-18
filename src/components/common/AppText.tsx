import { Text as NativeText, StyleSheet, type TextProps } from 'react-native';

type FontFace = 'RobotoCondensedRegular' | 'RobotoCondensedSemiBold' | 'RobotoCondensedBold';

export function AppText({ style, ...props }: TextProps) {
  const weight = StyleSheet.flatten(style)?.fontWeight;
  const numericWeight = typeof weight === 'string' ? Number.parseInt(weight, 10) : weight;
  const fontFamily: FontFace = typeof numericWeight === 'number' && numericWeight >= 700
    ? 'RobotoCondensedBold'
    : typeof numericWeight === 'number' && numericWeight >= 600
      ? 'RobotoCondensedSemiBold'
      : 'RobotoCondensedRegular';

  return <NativeText {...props} style={[style, { fontFamily }]} />;
}
