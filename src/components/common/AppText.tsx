import { Text as NativeText, StyleSheet, type TextProps } from 'react-native';

type FontFace = 'PoppinsRegular' | 'PoppinsSemiBold' | 'PoppinsBold';

export function AppText({ style, ...props }: TextProps) {
  const weight = StyleSheet.flatten(style)?.fontWeight;
  const numericWeight = typeof weight === 'string' ? Number.parseInt(weight, 10) : weight;
  const fontFamily: FontFace = typeof numericWeight === 'number' && numericWeight >= 700
    ? 'PoppinsBold'
    : typeof numericWeight === 'number' && numericWeight >= 600
      ? 'PoppinsSemiBold'
      : 'PoppinsRegular';

  return <NativeText {...props} style={[style, { fontFamily }]} />;
}
