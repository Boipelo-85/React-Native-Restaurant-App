import { Link, router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';

import { CustomerPage } from '@/components/customer/CustomerPage';
import { getSignedInCustomer, signOut, updateCustomerProfile, type CustomerProfile } from '@/services/customerAuthService';

export default function AccountScreen() {
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [form, setForm] = useState({ name: '', surname: '', contact_number: '', address: '' });
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setBusy(true); setError('');
    try { const customer = await getSignedInCustomer(); setProfile(customer?.profile ?? null); if (customer) setForm({ name: customer.profile.name, surname: customer.profile.surname, contact_number: customer.profile.contact_number, address: customer.profile.address }); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not load your account.'); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function save() {
    setSaving(true); setError(''); setMessage('');
    try { await updateCustomerProfile(form); setMessage('Your details have been saved.'); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save your details.'); }
    finally { setSaving(false); }
  }
  async function leave() {
    try { await signOut(); } catch { /* Local session is cleared even if the remote logout endpoint is unavailable. */ }
    setProfile(null); setMessage('You have signed out.'); router.replace('/account');
  }

  return <CustomerPage><Text style={styles.kicker}>YOUR DETAILS</Text><Text style={styles.title}>Account</Text>
    {busy ? <ActivityIndicator color="#a74631" style={{ marginTop: 30 }} /> : profile ? <View style={styles.card}>
      <Text style={styles.copy}>Signed in as <Text style={styles.strong}>{profile.email}</Text></Text>
      <Field label="FIRST NAME" value={form.name} set={(v) => setForm({ ...form, name: v })} /><Field label="SURNAME" value={form.surname} set={(v) => setForm({ ...form, surname: v })} /><Field label="CONTACT NUMBER" value={form.contact_number} set={(v) => setForm({ ...form, contact_number: v })} /><Field label="ADDRESS" value={form.address} set={(v) => setForm({ ...form, address: v })} />
      {!!message && <Text style={styles.success}>{message}</Text>}{!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <Pressable disabled={saving} onPress={() => void save()} style={styles.button}>{saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Save details</Text>}</Pressable>
      <Link href="/orders" style={styles.orderLink}>View my orders →</Link>
      <Pressable onPress={() => void leave()} style={styles.signOut}><Text style={styles.signOutText}>Sign out</Text></Pressable>
    </View> : <View style={styles.card}><Text style={styles.section}>Welcome</Text><Text style={styles.copy}>Sign in to save your details, place orders, and view your order history.</Text><Link href="/sign-in" style={styles.orderLink}>Sign in →</Link><Link href="/sign-up" style={styles.createLink}>Create an account</Link>{!!error && <Text style={styles.error}>{error}</Text>}</View>}
  </CustomerPage>;
}

function Field({ label, value, set }: { label: string; value: string; set: (value: string) => void }) { return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput value={value} onChangeText={set} style={styles.input} placeholder={label.toLowerCase()} placeholderTextColor="#9b9085" /></View>; }
const styles = StyleSheet.create({ kicker: { color: '#a44a36', fontSize: 9, letterSpacing: 1.6, fontWeight: '800' }, title: { color: '#302721', fontSize: 29, fontWeight: '900', marginTop: 4, marginBottom: 15 }, card: { width: '100%', backgroundColor: '#fff', borderColor: '#eee7de', borderWidth: 1, borderRadius: 18, padding: 17 }, copy: { color: '#71665d', fontSize: 11, lineHeight: 17 }, strong: { color: '#302721', fontWeight: '800' }, field: { marginTop: 12 }, label: { color: '#766a60', fontSize: 9, letterSpacing: 1, fontWeight: '800', marginBottom: 5 }, input: { height: 43, paddingHorizontal: 11, borderRadius: 10, borderColor: '#e5dbcf', borderWidth: 1, color: '#302721', fontSize: 12 }, section: { color: '#302721', fontSize: 16, fontWeight: '900', marginBottom: 5 }, button: { minHeight: 45, borderRadius: 11, backgroundColor: '#a74631', alignItems: 'center', justifyContent: 'center', marginTop: 16 }, buttonText: { color: '#fff', fontSize: 12, fontWeight: '800' }, orderLink: { color: '#a3422e', fontSize: 12, fontWeight: '800', marginTop: 16 }, createLink: { color: '#a3422e', fontSize: 12, fontWeight: '800', marginTop: 12 }, signOut: { borderTopWidth: 1, borderTopColor: '#eee7de', marginTop: 18, paddingTop: 14 }, signOutText: { color: '#8a4436', fontSize: 11, fontWeight: '800' }, success: { color: '#426544', marginTop: 10, fontSize: 11 }, error: { color: '#9a382b', marginTop: 10, fontSize: 11 }, });
