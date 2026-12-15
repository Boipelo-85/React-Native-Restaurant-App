import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';
import { CustomerPage } from '@/components/customer/CustomerPage';
import { completeCustomerAuthRedirect, customerProfileIsComplete } from '@/services/customerAuthService';

export default function AuthCallbackScreen() {
  const params = useLocalSearchParams<{ code?: string; flow?: string; next?: string; error?: string; error_description?: string }>();
  const { code, flow, next, error: authError, error_description: errorDescription } = params;
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const callbackUrl = new URL('reactnativerestaurantapp://auth/callback');
    for (const [key, value] of Object.entries({ code, flow, next, error: authError, error_description: errorDescription })) {
      if (typeof value === 'string') callbackUrl.searchParams.set(key, value);
    }
    completeCustomerAuthRedirect(callbackUrl.toString()).then((profile) => {
      if (!active || !profile) return;
      if (flow === 'recovery') {
        router.replace('/reset-password');
      } else if (!customerProfileIsComplete(profile)) {
        router.replace({ pathname: '/complete-profile', params: { next: next === 'checkout' ? 'checkout' : 'home' } });
      } else {
        router.replace(next === 'checkout' ? '/checkout' : '/');
      }
    }).catch((reason) => {
      if (active) setError(reason instanceof Error ? reason.message : 'We could not finish sign-in. Please try again.');
    });
    return () => { active = false; };
  }, [authError, code, errorDescription, flow, next]);

  return <CustomerPage contentStyle={styles.pageContent}>
    <View style={styles.card}>
      {error ? <>
        <Text style={styles.title}>Sign-in link issue</Text>
        <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
        <Pressable onPress={() => router.replace('/sign-in')} style={styles.button}><Text style={styles.buttonText}>Back to log in</Text></Pressable>
      </> : <>
        <ActivityIndicator color="#208AEF" />
        <Text style={styles.title}>Finishing sign in…</Text>
        <Text style={styles.copy}>This should only take a moment.</Text>
      </>}
    </View>
  </CustomerPage>;
}

const styles = StyleSheet.create({
  pageContent: { flexGrow: 1, justifyContent: 'center' },
  card: { width: '100%', maxWidth: 420, alignSelf: 'center', backgroundColor: '#fff', borderRadius: 24, padding: 24, borderColor: '#e0e8f1', borderWidth: 1 },
  title: { color: '#1f2c3b', textAlign: 'center', fontSize: 21, fontWeight: '800', marginTop: 12 },
  copy: { color: '#738194', textAlign: 'center', fontSize: 12, marginTop: 7 },
  error: { color: '#a82e2e', backgroundColor: '#fff0ef', padding: 10, borderRadius: 9, fontSize: 11, lineHeight: 16, marginTop: 10 },
  button: { minHeight: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#208AEF', marginTop: 15 },
  buttonText: { color: '#fff', fontSize: 12, fontWeight: '800' },
});
