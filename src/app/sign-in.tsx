import { Link, router, useLocalSearchParams } from 'expo-router';
import * as Linking from 'expo-linking';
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
  type CustomerProfile,
} from '@/services/customerAuthService';
import { validateLoginEmail } from '@/utils/authValidation';

export default function SignInScreen() {
  const { next, email: initialEmail } = useLocalSearchParams<{ next?: string; email?: string }>();
  const [email, setEmail] = useState(initialEmail ?? '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const emailError = touched ? validateLoginEmail(email) : undefined;

  const destination = next === 'checkout' ? '/checkout' : '/';
  function routeForProfile(profile: CustomerProfile) {
    if (!customerProfileIsComplete(profile)) {
      router.replace({ pathname: '/complete-profile', params: { next: next === 'checkout' ? 'checkout' : 'home' } });
      return;
    }
    router.replace(destination);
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
      const callback = Linking.createURL('auth/callback', { queryParams: { next: next === 'checkout' ? 'checkout' : 'home' } });
      const profile = await signInCustomerWithGoogle(callback);
      if (!profile) {
        setError('Google sign-in was cancelled. You can try again when you are ready.');
        return;
      }
      routeForProfile(profile);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Google sign-in failed. Please try again.');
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
          <Link href={{ pathname: '/sign-up', params: { next: next === 'checkout' ? 'checkout' : 'home' } }} asChild>
            <Pressable accessibilityRole="link" hitSlop={8}><Text style={styles.footerLink}>Create an account</Text></Pressable>
          </Link>
        </View>
        <View style={styles.adminFooter}>
          <Text style={styles.footerCopy}>Administrator?</Text>
          <Link href="/admin-sign-in" asChild>
            <Pressable accessibilityRole="link" hitSlop={8}><Text style={styles.footerLink}>Sign in</Text></Pressable>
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
  adminFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 12 },
  footerCopy: { color: '#738194', fontSize: 11 },
  footerLink: { color: theme.color.primary, fontSize: 11, fontWeight: '800' },
});
