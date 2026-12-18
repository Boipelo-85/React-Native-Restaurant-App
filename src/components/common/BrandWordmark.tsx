import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';
import { DEFAULT_RESTAURANT_INFO } from '@/constants/restaurant';
import { KataleEatsTheme as theme } from '@/theme/katale-eats';

export function BrandWordmark({
  compact = false,
  inverse = false,
  style,
}: {
  compact?: boolean;
  inverse?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.row, compact && styles.compactRow, style]}>
      <View style={[styles.mark, compact && styles.compactMark, inverse && styles.inverseMark]}>
        <Text style={[styles.markText, compact && styles.compactMarkText, inverse && styles.inverseMarkText]}>K</Text>
      </View>
      <Text style={[styles.name, compact && styles.compactName, inverse && styles.inverseName]}>
        {DEFAULT_RESTAURANT_INFO.name}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  compactRow: { gap: 7 },
  mark: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.color.primaryDark,
  },
  compactMark: { width: 30, height: 30, borderRadius: 9 },
  inverseMark: { backgroundColor: '#fff' },
  markText: { color: '#fff', fontSize: 21, fontWeight: '900', lineHeight: 25 },
  compactMarkText: { fontSize: 17, lineHeight: 20 },
  inverseMarkText: { color: theme.color.primaryDark },
  name: { color: theme.color.ink, fontSize: 17, fontWeight: '900', letterSpacing: -0.3 },
  compactName: { fontSize: 14 },
  inverseName: { color: '#fff' },
});
