import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { getRestaurant, saveRestaurantDetails, type RestaurantDetails } from '@/services/restaurantService';
import { uploadRestaurantLogo } from '@/services/storageService';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { formatOpeningHoursValue, normalizeOpeningHoursForAdmin } from '@/utils/openingHours';

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const empty: RestaurantDetails = {
  id: '',
  name: '', description: '', phone: '', email: '', address: '', currency: 'ZAR',
  timezone: 'Africa/Johannesburg', is_open: true, opening_hours: {}, delivery_fee: 0,
};

export default function RestaurantPage() {
  const [details, setDetails] = useState<RestaurantDetails>(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    void getRestaurant()
      .then(data => { if (data) setDetails({ ...empty, ...data, opening_hours: normalizeOpeningHoursForAdmin(data.opening_hours) }); })
      .catch(() => setMessage('Could not load restaurant details. Check the database connection and permissions.'))
      .finally(() => setLoading(false));
  }, []);
  function change<K extends keyof RestaurantDetails>(key: K, value: RestaurantDetails[K]) {
    setDetails(current => ({ ...current, [key]: value }));
  }
  function changeHours(day: string, hours: string) {
    setDetails(current => ({ ...current, opening_hours: { ...current.opening_hours, [day]: hours } }));
  }
  async function chooseLogo() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) { setMessage('Photo access is needed to upload the restaurant logo.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85 });
    const asset = result.assets?.[0];
    if (result.canceled || !asset) return;
    setLogoBusy(true); setMessage('');
    try {
      const response = await fetch(asset.uri);
      const buffer = await response.arrayBuffer();
      const url = await uploadRestaurantLogo(asset.fileName ?? `logo-${Date.now()}.jpg`, buffer, asset.mimeType ?? 'image/jpeg');
      change('logo_url', url);
    } catch {
      setMessage('Could not upload the logo. Try a JPG, PNG or WebP under 5 MB.');
    } finally { setLogoBusy(false); }
  }
  async function save() {
    setSaving(true); setMessage('');
    try {
      const saved = await saveRestaurantDetails(details);
      setDetails({ ...empty, ...saved, opening_hours: normalizeOpeningHoursForAdmin(saved.opening_hours) });
      setMessage('Restaurant details saved.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save details. Check your connection and administrator access.');
    } finally { setSaving(false); }
  }

  return <AdminLayout title="Restaurant details" description="Update your profile, contact details, hours, and service status.">
    <View style={styles.panel}>
      <Text style={styles.heading}>Restaurant profile</Text>
      {loading ? <ActivityIndicator color="#a44732" style={{ padding: 30 }} /> : <>
        <Text style={styles.label}>RESTAURANT NAME</Text>
        <TextInput value={details.name} onChangeText={value => change('name', value)} placeholder="Restaurant name" style={styles.input} />
        <Text style={styles.label}>DESCRIPTION</Text>
        <TextInput value={details.description} onChangeText={value => change('description', value)} placeholder="A short description" multiline style={[styles.input, styles.multiline]} />
        <View style={styles.row}>
          <View style={styles.column}><Text style={styles.label}>PHONE</Text><TextInput value={details.phone} onChangeText={value => change('phone', value)} placeholder="Contact phone" keyboardType="phone-pad" style={styles.input} /></View>
          <View style={styles.column}><Text style={styles.label}>EMAIL</Text><TextInput value={details.email} onChangeText={value => change('email', value)} placeholder="Contact email" keyboardType="email-address" autoCapitalize="none" style={styles.input} /></View>
        </View>
        <Text style={styles.label}>RESTAURANT LOGO</Text>
        <View style={styles.logoRow}>
          {details.logo_url ? <Image source={{ uri: details.logo_url }} style={styles.logoPreview} contentFit="cover" /> : <View style={[styles.logoPreview, styles.logoPlaceholder]}><Text style={styles.logoPlaceholderText}>No logo</Text></View>}
          <View style={styles.logoActions}>
            <Pressable disabled={logoBusy} onPress={() => void chooseLogo()} style={styles.logoButton}><Text style={styles.logoButtonText}>{logoBusy ? 'Uploading…' : details.logo_url ? 'Change logo' : 'Choose logo'}</Text></Pressable>
            {!!details.logo_url && <Pressable onPress={() => change('logo_url', null)}><Text style={styles.deleteText}>Remove</Text></Pressable>}
          </View>
        </View>
        <Text style={styles.label}>ADDRESS</Text>
        <TextInput value={details.address} onChangeText={value => change('address', value)} placeholder="Restaurant address" style={styles.input} />
        <View style={styles.row}>
          <View style={styles.column}><Text style={styles.label}>CURRENCY CODE</Text><TextInput value={details.currency} onChangeText={value => change('currency', value.toUpperCase())} maxLength={3} autoCapitalize="characters" placeholder="ZAR" style={styles.input} /></View>
          <View style={styles.column}><Text style={styles.label}>TIMEZONE</Text><TextInput value={details.timezone} onChangeText={value => change('timezone', value)} placeholder="Africa/Johannesburg" autoCapitalize="none" style={styles.input} /></View>
        </View>
        <Text style={[styles.label, styles.hoursHeading]}>OPENING HOURS</Text>
        <Text style={styles.help}>Use 24-hour times, for example 09:00–21:00. Leave closed days empty.</Text>
        {days.map(day => <View key={day} style={styles.hourRow}><Text style={styles.day}>{day}</Text><TextInput value={formatOpeningHoursValue(details.opening_hours[day.toLowerCase()])} onChangeText={value => changeHours(day.toLowerCase(), value)} placeholder="Closed" placeholderTextColor="#aaa99f" style={[styles.input, styles.hourInput]} /></View>)}
        <View style={styles.openRow}><View><Text style={styles.openTitle}>Accepting orders</Text><Text style={styles.openSub}>Customers can place orders while open.</Text></View><Switch value={details.is_open} onValueChange={value => change('is_open', value)} trackColor={{ true: '#b9472f' }} /></View>
        {message ? <Text style={styles.message}>{message}</Text> : null}
        <Pressable disabled={saving} onPress={() => void save()} style={[styles.button, saving && { opacity: .6 }]}><Text style={styles.buttonText}>{saving ? 'Saving…' : 'Save restaurant details'}</Text></Pressable>
      </>}
    </View>
  </AdminLayout>;
}

const styles = StyleSheet.create({
  panel: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ecece8', borderRadius: 14, padding: 20, marginBottom: 16, maxWidth: 760 },
  heading: { fontSize: 14, fontWeight: '700', color: '#2d2d28', marginBottom: 14 },
  label: { fontSize: 9, letterSpacing: .8, fontWeight: '700', color: '#77776f', marginTop: 10, marginBottom: 6 },
  input: { minHeight: 43, borderWidth: 1, borderColor: '#e5e5df', borderRadius: 8, paddingHorizontal: 12, fontSize: 12, color: '#292923' },
  multiline: { height: 78, paddingTop: 10, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 12 },
  column: { flex: 1 },
  hoursHeading: { marginTop: 20 },
  help: { fontSize: 10, lineHeight: 16, color: '#898980', marginBottom: 8 },
  hourRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  day: { width: 92, fontSize: 11, color: '#4a4a43' },
  hourInput: { flex: 1, minHeight: 38 },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  logoPreview: { width: 72, height: 72, borderRadius: 12, backgroundColor: '#f0ece6' },
  logoPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  logoPlaceholderText: { fontSize: 9, color: '#a39a90' },
  logoActions: { gap: 8, alignItems: 'flex-start' },
  logoButton: { borderWidth: 1, borderColor: '#deded7', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  logoButtonText: { fontSize: 11, fontWeight: '700', color: '#a44732' },
  deleteText: { fontSize: 10, color: '#a6372a' },
  openRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#f0f0ec' },
  openTitle: { fontSize: 12, fontWeight: '600', color: '#35352f' },
  openSub: { fontSize: 10, color: '#898980', marginTop: 4 },
  message: { fontSize: 12, color: '#a44732', marginTop: 12 },
  button: { backgroundColor: '#a94430', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 8, alignSelf: 'flex-start', marginTop: 16 },
  buttonText: { fontSize: 12, fontWeight: '700', color: '#fff' },
});
