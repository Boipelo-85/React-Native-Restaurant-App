import { Link, router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type TextInputInstance } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';
import { AuthDivider, GoogleButton } from '@/components/auth/GoogleButton';
import { AuthField } from '@/components/auth/AuthField';
import { CustomerPage } from '@/components/customer/CustomerPage';
import { BrandWordmark } from '@/components/common/BrandWordmark';
import { isSupabaseConfigured } from '@/services/supabaseClient';
import { KataleEatsTheme as theme } from '@/theme/katale-eats';
import {
  customerProfileIsComplete,
  signInCustomer,
  signInCustomerWithGoogle,
  makeGoogleRedirectUri,
  type CustomerProfile,
} from '@/services/customerAuthService';
import { clearGoogleAuthIntent } from '@/utils/googleAuthIntent';
import { validateLoginEmail } from '@/utils/authValidation';
import { decideAuthDestination, type AuthIntent } from '@/utils/authRouting';
import { googleSignInErrorMessage } from '@/utils/googleOAuthFlow';
import { useCart } from '@/store/cart-context';

export default function SignInScreen() {
  const { next, email: initialEmail, expired, signOutError } = useLocalSearchParams<{ next?: string; email?: string; expired?: string; signOutError?: string }>();
  const { persistBeforeExternalAuth } = useCart();
  const [email, setEmail] = useState(initialEmail ?? '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const emailError = touched ? validateLoginEmail(email) : undefined;

  function routeForProfile(profile: CustomerProfile, intent: AuthIntent = next === 'checkout' ? 'checkout' : 'home') {
    const decision = decideAuthDestination({
      authenticated: true,
      roleResolution: { status: 'resolved', role: profile.role },
      currentArea: 'auth',
      intent,
      incompleteGoogleProfile: !customerProfileIsComplete(profile),
    });
    if (decision.destination) router.replace(decision.destination);
  }

  async function submit() {
    setTouched(true);
    setError('');
    if (validateLoginEmail(email) || !password) {
      if (!password) setError('Enter your password.');
      return;
    }
    setBusy(true);
    try {
      routeForProfile(await signInCustomer(email, password));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Email or password is incorrect.');
    } finally {
      setBusy(false);
    }
  }

  async function continueWithGoogle() {
    setGoogleBusy(true);
    setError('');
    try {
      const intent = next === 'checkout' ? 'checkout' : 'home';
      if (intent === 'checkout') await persistBeforeExternalAuth();
      const result = await signInCustomerWithGoogle(makeGoogleRedirectUri(), intent);
      if (result.status === 'cancelled') {
        setError('Google sign-in was cancelled. You can try again when you are ready.');
        return;
      }
      if (result.status === 'dismissed') {
        setError('The Google sign-in window was closed before sign-in finished. You can try again.');
        return;
      }
      routeForProfile(result.profile, intent);
      await clearGoogleAuthIntent();
    } catch (reason) {
      setError(googleSignInErrorMessage(reason));
    } finally {
      setGoogleBusy(false);
    }
  }

  return (
    <CustomerPage keyboardAware contentStyle={styles.pageContent}>
      <View style={styles.card}>
        <BrandWordmark style={styles.brandWordmark} />
        <Text style={styles.eyebrow}>WELCOME BACK</Text>
        <Text style={styles.title}>Log in</Text>
        <Text style={styles.subtitle}>Log in to place an order and keep your details together.</Text>
        {expired === '1' ? <Text style={styles.notice}>Your session expired. Sign in to continue.</Text> : null}
        {!!signOutError && <Text style={styles.notice}>{signOutError}</Text>}
        <AuthField ref={emailRef} label="Email" value={email} onChangeText={setEmail} error={emailError} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" returnKeyType="next" onBlur={() => setTouched(true)} onSubmitEditing={() => passwordRef.current?.focus()} />
        <AuthField ref={passwordRef} label="Password" value={password} onChangeText={setPassword} placeholder="Your password" secureTextEntry autoCapitalize="none" autoComplete="current-password" textContentType="password" returnKeyType="done" onSubmitEditing={() => void submit()} />
        <View style={styles.forgotRow}><View /><Link href="/forgot-password" style={styles.forgot}>Forgot password?</Link></View>
        {!isSupabaseConfigured ? <Text style={styles.notice}>Connect the app to Supabase using its project URL and publishable key.</Text> : null}
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        <Pressable accessibilityRole="button" disabled={busy || !isSupabaseConfigured} onPress={() => void submit()} style={[styles.primaryButton, (busy || !isSupabaseConfigured) && styles.disabled]}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Log in</Text>}
        </Pressable>
        <AuthDivider />
        <GoogleButton busy={googleBusy} onPress={() => void continueWithGoogle()} />
        <View style={styles.footer}>
          <Text style={styles.footerCopy}>New here?</Text>
          <Link href={{ pathname: '/register', params: { next: next === 'checkout' ? 'checkout' : 'home' } }} asChild>
            <Pressable accessibilityRole="link" hitSlop={8}><Text style={styles.footerLink}>Create an account</Text></Pressable>
          </Link>
        </View>
      </View>
    </CustomerPage>
  );
}

const styles = StyleSheet.create({
  pageContent: { paddingTop: 18, paddingBottom: 36 },
  card: { width: '100%', maxWidth: 450, alignSelf: 'center', backgroundColor: '#fff', borderRadius: 24, padding: 24, borderColor: '#e0e8f1', borderWidth: 1, shadowColor: '#193552', shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  brandWordmark: { alignSelf: 'center', marginBottom: 10 },
  eyebrow: { color: '#6a7d92', textAlign: 'center', fontSize: 9, letterSpacing: 1.6, fontWeight: '800' },
  title: { color: '#1f2c3b', textAlign: 'center', fontSize: 27, fontWeight: '800', marginTop: 7 },
  subtitle: { color: '#738194', textAlign: 'center', fontSize: 12, lineHeight: 18, marginTop: 6, marginBottom: 15 },
  forgotRow: { minHeight: 44, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  forgot: { color: theme.color.primary, fontSize: 11, fontWeight: '700', paddingVertical: 10 },
  primaryButton: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.color.primary, marginTop: 7 },
  primaryText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  disabled: { opacity: 0.55 },
  notice: { color: '#52697e', backgroundColor: '#edf5fc', padding: 11, borderRadius: 10, fontSize: 11, lineHeight: 16, marginTop: 10 },
  error: { color: '#a82e2e', backgroundColor: '#fff0ef', padding: 10, borderRadius: 9, fontSize: 11, lineHeight: 16, marginTop: 10 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 17 },
  footerCopy: { color: '#738194', fontSize: 11 },
  footerLink: { color: theme.color.primary, fontSize: 11, fontWeight: '800' },
});
