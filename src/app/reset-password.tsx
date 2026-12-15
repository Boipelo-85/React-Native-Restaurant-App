import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';
import { AuthField } from '@/components/auth/AuthField';
import { CustomerPage } from '@/components/customer/CustomerPage';
import { updateCustomerPassword } from '@/services/customerAuthService';
import { validatePassword } from '@/utils/authValidation';

export default function ResetPasswordScreen() {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setSubmitted(true);
    setError('');
    if (validatePassword(password) || confirmation !== password) return;
    setBusy(true);
    try {
      await updateCustomerPassword(password);
      router.replace('/sign-in');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'We could not update your password. Request a new reset link.');
    } finally {
      setBusy(false);
    }
  }

  return <CustomerPage keyboardAware contentStyle={styles.pageContent}>
    <View style={styles.card}>
      <Text style={styles.eyebrow}>SECURE YOUR ACCOUNT</Text>
      <Text style={styles.title}>Set a new password</Text>
      <Text style={styles.copy}>Use at least 8 characters with a letter and a number.</Text>
      <AuthField label="New password" value={password} onChangeText={setPassword} error={submitted ? validatePassword(password) : undefined} secureTextEntry autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" />
      <AuthField label="Confirm new password" value={confirmation} onChangeText={setConfirmation} error={submitted && confirmation !== password ? 'Passwords do not match.' : undefined} secureTextEntry autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" returnKeyType="done" onSubmitEditing={() => void submit()} />
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => void submit()} style={[styles.button, busy && styles.disabled]}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Update password</Text>}
      </Pressable>
    </View>
  </CustomerPage>;
}

const styles = StyleSheet.create({
  pageContent: { paddingTop: 18, paddingBottom: 36 },
  card: { width: '100%', maxWidth: 450, alignSelf: 'center', backgroundColor: '#fff', borderRadius: 24, padding: 24, borderColor: '#e0e8f1', borderWidth: 1 },
  eyebrow: { color: '#6a7d92', textAlign: 'center', fontSize: 9, letterSpacing: 1.5, fontWeight: '800' },
  title: { color: '#1f2c3b', textAlign: 'center', fontSize: 25, fontWeight: '800', marginTop: 7 },
  copy: { color: '#738194', textAlign: 'center', fontSize: 12, lineHeight: 18, marginTop: 6, marginBottom: 12 },
  button: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#208AEF', marginTop: 16 },
  disabled: { opacity: 0.55 },
  buttonText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  error: { color: '#a82e2e', backgroundColor: '#fff0ef', padding: 10, borderRadius: 9, fontSize: 11, lineHeight: 16, marginTop: 10 },
});
