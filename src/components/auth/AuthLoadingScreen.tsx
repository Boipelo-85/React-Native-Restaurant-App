import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';

export function AuthLoadingScreen({ label }: { label: string }) {
  return (
    <View style={styles.page}>
      <ActivityIndicator color="#E8450C" />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F7F7F7',
    padding: 24,
  },
  label: { marginTop: 12, color: '#555555', fontSize: 13 },
});
