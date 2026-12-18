import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import { AppText as Text } from '@/components/common/AppText';
import { KataleEatsTheme as theme } from '@/theme/katale-eats';

const dashboardUrl = process.env.EXPO_PUBLIC_ADMIN_DASHBOARD_URL;

export function AdminMobileNotice() {
  const [error, setError] = useState('');

  async function openDashboard() {
    setError('');
    if (!dashboardUrl || !/^https?:\/\//i.test(dashboardUrl)) {
      setError('Set EXPO_PUBLIC_ADMIN_DASHBOARD_URL to your web dashboard address.');
      return;
    }

    try {
      await Linking.openURL(dashboardUrl);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The dashboard link could not be opened.');
    }
  }

  return (
    <View style={styles.page}>
      <View style={styles.card}>
        <Text style={styles.title}>The dashboard is available on the web</Text>
        <Text style={styles.copy}>Use the web dashboard to manage the restaurant. You can still browse the customer menu here.</Text>
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        <Pressable accessibilityRole="button" onPress={() => void openDashboard()} style={styles.button}>
          <Text style={styles.buttonText}>Open dashboard</Text>
        </Pressable>
        <Link href="/" style={styles.link}>Browse the customer menu</Link>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: '#F7F7F7' },
  card: { width: '100%', maxWidth: 460, alignSelf: 'center', padding: 26, borderRadius: 18, backgroundColor: '#FFFFFF' },
  title: { color: '#1F2024', fontSize: 23, fontWeight: '800', textAlign: 'center' },
  copy: { color: '#555555', fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 10 },
  button: { minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 24, backgroundColor: theme.color.primary, marginTop: 18 },
  buttonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  link: { color: theme.color.primary, fontSize: 12, fontWeight: '700', textAlign: 'center', marginTop: 16 },
  error: { color: '#A82E2E', backgroundColor: '#FFF0EF', padding: 10, borderRadius: 8, fontSize: 12, marginTop: 12 },
});
