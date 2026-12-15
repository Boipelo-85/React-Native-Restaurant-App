import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';
import { AuthField } from '@/components/auth/AuthField';
import { CustomerPage } from '@/components/customer/CustomerPage';
import { getSignedInCustomer, updateCustomerProfile } from '@/services/customerAuthService';
import { validateAddress, validateName, validateSouthAfricanPhone } from '@/utils/authValidation';

export default function CompleteProfileScreen() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [form, setForm] = useState({ name: '', surname: '', contact_number: '', address: '' });
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getSignedInCustomer().then((customer) => {
      if (!active) return;
      if (!customer) {
        router.replace({ pathname: '/sign-in', params: { next: next === 'checkout' ? 'checkout' : 'home' } });
        return;
      }
      setForm({ name: customer.profile.name, surname: customer.profile.surname, contact_number: customer.profile.contact_number, address: customer.profile.address });
    }).catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : 'We could not load your profile.'); }).finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [next]);

  const errors = {
    name: validateName(form.name, 'Name'),
    surname: validateName(form.surname, 'Surname'),
    contact_number: validateSouthAfricanPhone(form.contact_number),
    address: validateAddress(form.address),
  };

  async function save() {
    setSubmitted(true);
    if (Object.values(errors).some(Boolean)) return;
    setBusy(true);
    setError('');
    try {
      await updateCustomerProfile({ ...form, name: form.name.trim(), surname: form.surname.trim(), contact_number: form.contact_number.trim(), address: form.address.trim() });
      router.replace(next === 'checkout' ? '/checkout' : '/account');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'We could not save those details.');
    } finally {
      setBusy(false);
    }
  }

  const fieldError = (key: keyof typeof errors) => submitted ? errors[key] : undefined;
  return <CustomerPage keyboardAware contentStyle={styles.pageContent}>
    <View style={styles.card}>
      <Text style={styles.eyebrow}>ONE MORE STEP</Text>
      <Text style={styles.title}>Complete your profile</Text>
      <Text style={styles.subtitle}>Add the contact details we need to deliver orders and link them to your account.</Text>
      {!loaded ? <ActivityIndicator color="#208AEF" style={{ marginTop: 24 }} /> : <>
        <AuthField label="Name" value={form.name} onChangeText={(name) => setForm((current) => ({ ...current, name }))} error={fieldError('name')} autoComplete="given-name" />
        <AuthField label="Surname" value={form.surname} onChangeText={(surname) => setForm((current) => ({ ...current, surname }))} error={fieldError('surname')} autoComplete="family-name" />
        <AuthField label="Contact number" value={form.contact_number} onChangeText={(contact_number) => setForm((current) => ({ ...current, contact_number }))} error={fieldError('contact_number')} keyboardType="phone-pad" autoComplete="tel" placeholder="+27 or 0…" />
        <AuthField label="Address" value={form.address} onChangeText={(address) => setForm((current) => ({ ...current, address }))} error={fieldError('address')} autoComplete="street-address" placeholder="Street, suburb, city" />
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        <Text style={styles.note}>Saved cards are added securely through Paystack after a successful payment. Entering full card details here is not supported.</Text>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => void save()} style={[styles.button, busy && styles.disabled]}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Save and continue</Text>}
        </Pressable>
      </>}
    </View>
  </CustomerPage>;
}

const styles = StyleSheet.create({
  pageContent: { paddingTop: 18, paddingBottom: 36 },
  card: { width: '100%', maxWidth: 460, alignSelf: 'center', backgroundColor: '#fff', borderRadius: 24, padding: 22, borderColor: '#e0e8f1', borderWidth: 1 },
  eyebrow: { color: '#6a7d92', textAlign: 'center', fontSize: 9, letterSpacing: 1.6, fontWeight: '800' },
  title: { color: '#1f2c3b', textAlign: 'center', fontSize: 25, fontWeight: '800', marginTop: 7 },
  subtitle: { color: '#738194', textAlign: 'center', fontSize: 12, lineHeight: 18, marginTop: 6, marginBottom: 7 },
  note: { color: '#738194', fontSize: 10, lineHeight: 15, marginTop: 12 },
  button: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#208AEF', marginTop: 16 },
  disabled: { opacity: 0.55 },
  buttonText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  error: { color: '#a82e2e', backgroundColor: '#fff0ef', padding: 10, borderRadius: 9, fontSize: 11, lineHeight: 16, marginTop: 10 },
});
