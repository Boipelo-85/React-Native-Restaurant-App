import { Pressable, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import { AppText as Text } from '@/components/common/AppText';
import { KataleEatsTheme as theme } from '@/theme/katale-eats';

export function RoleLookupErrorScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={styles.page}>
      <View style={styles.card}>
        <Text style={styles.title}>Couldn’t verify your access</Text>
        <Text accessibilityRole="alert" style={styles.copy}>
          We’ve limited this account to customer features until its role can be checked.
        </Text>
        <Pressable accessibilityRole="button" onPress={onRetry} style={styles.button}>
          <Text style={styles.buttonText}>Retry</Text>
        </Pressable>
        <Link href="/" style={styles.link}>Continue to the customer menu</Link>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: '#F7F7F7' },
  card: { width: '100%', maxWidth: 420, alignSelf: 'center', padding: 24, borderRadius: 16, backgroundColor: '#FFFFFF' },
  title: { color: '#1F2024', fontSize: 21, fontWeight: '800', textAlign: 'center' },
  copy: { color: '#555555', fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 10 },
  button: { minHeight: 46, justifyContent: 'center', alignItems: 'center', borderRadius: 24, backgroundColor: theme.color.primary, marginTop: 18 },
  buttonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  link: { color: theme.color.primary, fontSize: 12, fontWeight: '700', textAlign: 'center', marginTop: 16 },
});
