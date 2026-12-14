import { Link, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';

import { CustomerPage } from '@/components/customer/CustomerPage';
import { registerCustomer } from '@/services/customerAuthService';
import { isSupabaseConfigured } from '@/services/supabaseClient';

export default function SignUpScreen() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [form, setForm] = useState({ name: '', surname: '', contact_number: '', address: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const change = (field: keyof typeof form, value: string) => setForm((current) => ({ ...current, [field]: value }));

  async function submit() {
    if (Object.values(form).some((value) => !value.trim())) { setError('Please fill in every field.'); return; }
    if (form.password.length < 8) { setError('Choose a password with at least 8 characters.'); return; }
    setBusy(true); setError(''); setMessage('');
    try {
      const result = await registerCustomer(form);
      if (result.confirmationRequired) {
        setMessage('Your account is ready. Check your email to confirm it, then sign in.');
      } else {
        router.replace(next === 'checkout' ? '/checkout' : '/account');
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'We could not create your account.');
    } finally { setBusy(false); }
  }

  return (
    <CustomerPage>
      <View style={styles.card}>
        <Text style={styles.kicker}>JOIN THE TABLE</Text>
        <Text style={styles.title}>Create your account</Text>
        <Text style={styles.copy}>Your details help us get every order to the right person.</Text>
        <Field label="FIRST NAME" value={form.name} onChangeText={(value) => change('name', value)} placeholder="First name" autoComplete="given-name" />
        <Field label="SURNAME" value={form.surname} onChangeText={(value) => change('surname', value)} placeholder="Surname" autoComplete="family-name" />
        <Field label="CONTACT NUMBER" value={form.contact_number} onChangeText={(value) => change('contact_number', value)} placeholder="+27 …" keyboardType="phone-pad" autoComplete="tel" />
        <Field label="DELIVERY ADDRESS" value={form.address} onChangeText={(value) => change('address', value)} placeholder="Street address, suburb" autoComplete="street-address" />
        <Field label="EMAIL ADDRESS" value={form.email} onChangeText={(value) => change('email', value)} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <Field label="PASSWORD" value={form.password} onChangeText={(value) => change('password', value)} placeholder="At least 8 characters" secureTextEntry autoCapitalize="none" autoComplete="new-password" />
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {!!message && <Text style={styles.message}>{message}</Text>}
        {!isSupabaseConfigured && <Text style={styles.notice}>Add the public Supabase URL and anon key to your local app environment.</Text>}
        <Pressable disabled={busy || !isSupabaseConfigured} onPress={() => void submit()} style={[styles.button, (busy || !isSupabaseConfigured) && styles.disabled]}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Create account</Text>}
        </Pressable>
        <View style={styles.bottom}><Text style={styles.bottomText}>Already have an account? </Text><Link href={{ pathname: '/sign-in', params: { next: next === 'checkout' ? 'checkout' : 'account' } }} style={styles.link}>Sign in</Link></View>
      </View>
    </CustomerPage>
  );
}

function Field(props: { label: string; value: string; onChangeText: (value: string) => void; placeholder: string; autoComplete?: 'given-name' | 'family-name' | 'tel' | 'street-address' | 'email' | 'new-password'; keyboardType?: 'default' | 'email-address' | 'phone-pad'; autoCapitalize?: 'none' | 'sentences'; secureTextEntry?: boolean }) {
  return <View style={styles.field}><Text style={styles.label}>{props.label}</Text><TextInput {...props} accessibilityLabel={props.label} style={styles.input} placeholderTextColor="#9b9085" /></View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', borderColor: '#eee7de', borderWidth: 1, borderRadius: 20, padding: 22, marginTop: 5 },
  kicker: { color: '#a44a36', fontSize: 9, letterSpacing: 1.6, fontWeight: '800' },
  title: { color: '#302721', fontSize: 26, fontWeight: '900', marginTop: 5 },
  copy: { color: '#82766c', fontSize: 12, lineHeight: 18, marginTop: 5, marginBottom: 8 },
  field: { marginTop: 11 },
  label: { color: '#766a60', fontSize: 9, letterSpacing: 1, fontWeight: '800', marginBottom: 6 },
  input: { height: 44, paddingHorizontal: 12, borderRadius: 10, borderColor: '#e5dbcf', borderWidth: 1, backgroundColor: '#fffdf9', color: '#302721', fontSize: 12 },
  button: { minHeight: 47, backgroundColor: '#a74631', borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginTop: 17 },
  disabled: { opacity: 0.52 },
  buttonText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  error: { color: '#9a382b', fontSize: 11, lineHeight: 16, marginTop: 10 },
  message: { color: '#426544', backgroundColor: '#edf2e9', fontSize: 11, lineHeight: 16, padding: 10, borderRadius: 9, marginTop: 10 },
  notice: { color: '#7c633b', backgroundColor: '#f8f1e6', fontSize: 10, lineHeight: 15, padding: 10, borderRadius: 9, marginTop: 10 },
  bottom: { flexDirection: 'row', justifyContent: 'center', marginTop: 17 },
  bottomText: { color: '#82766c', fontSize: 11 },
  link: { color: '#a3422e', fontSize: 11, fontWeight: '800' },
});
