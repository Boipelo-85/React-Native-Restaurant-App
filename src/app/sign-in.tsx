import { Link, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';

import { CustomerPage } from '@/components/customer/CustomerPage';
import { signInCustomer } from '@/services/customerAuthService';
import { isSupabaseConfigured } from '@/services/supabaseClient';

export default function SignInScreen() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setBusy(true); setError('');
    try {
      await signInCustomer(email, password);
      router.replace(next === 'checkout' ? '/checkout' : '/account');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'We could not sign you in.');
    } finally { setBusy(false); }
  }

  return (
    <CustomerPage>
      <View style={styles.card}>
        <Text style={styles.kicker}>WELCOME BACK</Text>
        <Text style={styles.title}>Sign in</Text>
        <Text style={styles.copy}>Sign in to place orders and keep track of your favourites.</Text>
        <Text style={styles.label}>EMAIL ADDRESS</Text>
        <TextInput value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="you@example.com" placeholderTextColor="#9b9085" style={styles.input} accessibilityLabel="Email address" />
        <Text style={styles.label}>PASSWORD</Text>
        <TextInput value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" placeholder="Your password" placeholderTextColor="#9b9085" style={styles.input} onSubmitEditing={() => void submit()} accessibilityLabel="Password" />
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {!isSupabaseConfigured && <Text style={styles.notice}>Supabase isn’t connected. Add the public Supabase URL and anon key to your local app environment.</Text>}
        <Pressable disabled={busy || !email || !password || !isSupabaseConfigured} onPress={() => void submit()} style={[styles.button, (busy || !email || !password || !isSupabaseConfigured) && styles.disabled]}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Sign in securely</Text>}
        </Pressable>
        <View style={styles.bottom}><Text style={styles.bottomText}>New here? </Text><Link href={{ pathname: '/sign-up', params: { next: next === 'checkout' ? 'checkout' : 'account' } }} style={styles.link}>Create an account</Link></View>
      </View>
    </CustomerPage>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', borderColor: '#eee7de', borderWidth: 1, borderRadius: 20, padding: 22, marginTop: 5 },
  kicker: { color: '#a44a36', fontSize: 9, letterSpacing: 1.6, fontWeight: '800' },
  title: { color: '#302721', fontSize: 28, fontWeight: '900', marginTop: 5 },
  copy: { color: '#82766c', fontSize: 12, lineHeight: 18, marginTop: 5, marginBottom: 18 },
  label: { color: '#766a60', fontSize: 9, letterSpacing: 1, fontWeight: '800', marginBottom: 6, marginTop: 11 },
  input: { height: 46, paddingHorizontal: 12, borderRadius: 10, borderColor: '#e5dbcf', borderWidth: 1, backgroundColor: '#fffdf9', color: '#302721', fontSize: 13 },
  button: { minHeight: 47, backgroundColor: '#a74631', borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginTop: 17 },
  disabled: { opacity: 0.52 },
  buttonText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  error: { color: '#9a382b', fontSize: 11, lineHeight: 16, marginTop: 10 },
  notice: { color: '#7c633b', backgroundColor: '#f8f1e6', fontSize: 10, lineHeight: 15, padding: 10, borderRadius: 9, marginTop: 10 },
  bottom: { flexDirection: 'row', justifyContent: 'center', marginTop: 17 },
  bottomText: { color: '#82766c', fontSize: 11 },
  link: { color: '#a3422e', fontSize: 11, fontWeight: '800' },
});
