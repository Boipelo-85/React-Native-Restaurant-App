import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';
import { CustomerPage } from '@/components/customer/CustomerPage';
import { completeCustomerAuthRedirect, customerProfileIsComplete, isGoogleSignInInProgress } from '@/services/customerAuthService';
import { decideAuthDestination } from '@/utils/authRouting';
import { clearGoogleAuthIntent, readGoogleAuthIntent } from '@/utils/googleAuthIntent';
import { googleSignInErrorMessage } from '@/utils/googleOAuthFlow';

export default function AuthCallbackScreen() {
  const params = useLocalSearchParams<{ code?: string; flow?: string; next?: string; error?: string; error_description?: string }>();
  const { code, flow, next, error: authError, error_description: errorDescription } = params;
  const [error, setError] = useState('');

  useEffect(() => {
    if (isGoogleSignInInProgress()) return;
    let active = true;
    const callbackUrl = new URL('reactnativerestaurantapp://auth/callback');
    for (const [key, value] of Object.entries({ code, flow, next, error: authError, error_description: errorDescription })) {
      if (typeof value === 'string') callbackUrl.searchParams.set(key, value);
    }
    void (async () => {
      try {
        const profile = await completeCustomerAuthRedirect(callbackUrl.toString());
        if (!profile) throw new Error('Google sign-in did not return a session.');
        if (!active) return;
        if (flow === 'recovery') {
          router.replace('/reset-password');
          await clearGoogleAuthIntent();
          return;
        }
        const savedIntent = await readGoogleAuthIntent();
        const intent = savedIntent ?? (next === 'checkout' ? 'checkout' : 'home');
        const decision = decideAuthDestination({
          authenticated: true,
          roleResolution: { status: 'resolved', role: profile.role },
          currentArea: 'auth',
          intent,
          incompleteGoogleProfile: !customerProfileIsComplete(profile),
        });
        if (decision.destination) router.replace(decision.destination);
        await clearGoogleAuthIntent();
      } catch (reason) {
        await clearGoogleAuthIntent();
        if (active) setError(googleSignInErrorMessage(reason));
      }
    })();
    return () => { active = false; };
  }, [authError, code, errorDescription, flow, next]);

  return <CustomerPage contentStyle={styles.pageContent}>
    <View style={styles.card}>
      {error ? <>
        <Text style={styles.title}>Sign-in link issue</Text>
        <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
        <Pressable onPress={() => router.replace('/login')} style={styles.button}><Text style={styles.buttonText}>Back to log in</Text></Pressable>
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
