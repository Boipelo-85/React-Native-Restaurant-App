import { Link } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';
import { AuthField } from '@/components/auth/AuthField';
import { CustomerPage } from '@/components/customer/CustomerPage';
import { sendCustomerPasswordReset } from '@/services/customerAuthService';
import { isSupabaseConfigured } from '@/services/supabaseClient';
import { validateEmail } from '@/utils/authValidation';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit() {
    setSubmitted(true);
    setError('');
    setMessage('');
    if (validateEmail(email)) return;
    setBusy(true);
    try {
      await sendCustomerPasswordReset(email);
      setMessage('If an account exists for that address, a password reset link is on its way.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'We could not send the reset email. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return <CustomerPage keyboardAware contentStyle={styles.pageContent}>
    <View style={styles.card}>
      <Text style={styles.eyebrow}>ACCOUNT RECOVERY</Text>
      <Text style={styles.title}>Forgot password?</Text>
      <Text style={styles.copy}>Enter your email and we’ll send a secure link to reset your password.</Text>
      <AuthField label="Email" value={email} onChangeText={setEmail} error={submitted ? validateEmail(email) : undefined} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" returnKeyType="send" onSubmitEditing={() => void submit()} />
      {!isSupabaseConfigured ? <Text style={styles.notice}>Connect the app to Supabase to send a reset link.</Text> : null}
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {!!message && <Text style={styles.notice}>{message}</Text>}
      <Pressable accessibilityRole="button" disabled={busy || !isSupabaseConfigured} onPress={() => void submit()} style={[styles.button, busy && styles.disabled]}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Send reset link</Text>}
      </Pressable>
      <Link href="/sign-in" style={styles.link}>Back to log in</Link>
    </View>
  </CustomerPage>;
}

const styles = StyleSheet.create({
  pageContent: { paddingTop: 18, paddingBottom: 36 },
  card: { width: '100%', maxWidth: 450, alignSelf: 'center', backgroundColor: '#fff', borderRadius: 24, padding: 24, borderColor: '#e0e8f1', borderWidth: 1 },
  eyebrow: { color: '#6a7d92', textAlign: 'center', fontSize: 9, letterSpacing: 1.5, fontWeight: '800' },
  title: { color: '#1f2c3b', textAlign: 'center', fontSize: 25, fontWeight: '800', marginTop: 7 },
  copy: { color: '#738194', textAlign: 'center', fontSize: 12, lineHeight: 18, marginTop: 6, marginBottom: 15 },
  button: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#208AEF', marginTop: 16 },
  disabled: { opacity: 0.55 },
  buttonText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  link: { color: '#208AEF', fontSize: 11, fontWeight: '800', textAlign: 'center', marginTop: 18 },
  error: { color: '#a82e2e', backgroundColor: '#fff0ef', padding: 10, borderRadius: 9, fontSize: 11, lineHeight: 16, marginTop: 10 },
  notice: { color: '#52697e', backgroundColor: '#edf5fc', padding: 11, borderRadius: 10, fontSize: 11, lineHeight: 16, marginTop: 10 },
});
