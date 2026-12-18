import { Link, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';
import * as WebBrowser from 'expo-web-browser';

import { CustomerPage } from '@/components/customer/CustomerPage';
import { customerProfileIsComplete, getSignedInCustomer, listCustomerCards, saveCustomerCard, updateCustomerProfile, type CustomerProfile, type CustomerSavedCard } from '@/services/customerAuthService';
import { getRestaurantInfo, initializeCustomerPayment, placeCustomerOrder, verifyCustomerPayment } from '@/services/customerService';
import type { RestaurantInfo } from '@/services/customerService';
import { useCart } from '@/store/cart-context';
import { formatCurrency } from '@/utils/formatCurrency';

export default function CheckoutScreen() {
  const { items, subtotal, idempotencyKey, clearCart, isHydrated, persistenceError } = useCart();
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [restaurant, setRestaurant] = useState<RestaurantInfo | null>(null);
  const [fulfillment, setFulfillment] = useState<'pickup' | 'delivery'>('pickup');
  const [form, setForm] = useState({ name: '', surname: '', contact_number: '', address: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saveCard, setSaveCard] = useState(false);
  const [cards, setCards] = useState<CustomerSavedCard[]>([]);
  const [cardId, setCardId] = useState<string | null>(null);
  const closed = !!restaurant && !restaurant.is_open;

  useEffect(() => {
    let active = true;
    Promise.all([getSignedInCustomer(), getRestaurantInfo()]).then(async ([customer, info]) => {
      if (!active) return;
      if (customer && !customerProfileIsComplete(customer.profile)) {
        router.replace({ pathname: '/complete-profile', params: { next: 'checkout' } });
        return;
      }
      setProfile(customer?.profile ?? null);
      setRestaurant(info);
      if (customer) {
        setForm((current) => ({ ...current, name: customer.profile.name, surname: customer.profile.surname, contact_number: customer.profile.contact_number, address: customer.profile.address }));
        const saved = await listCustomerCards();
        setCards(saved);
        setCardId(saved.find((card) => card.is_default)?.id ?? saved[0]?.id ?? null);
      }
    }).catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : 'Could not load checkout.'); });
    return () => { active = false; };
  }, []);

  async function submit() {
    if (!isHydrated) { setError('Your bag is still being restored. Please wait a moment and try again.'); return; }
    if (!profile) { router.push({ pathname: '/login', params: { next: 'checkout' } }); return; }
    if (!customerProfileIsComplete(profile)) { router.push({ pathname: '/complete-profile', params: { next: 'checkout' } }); return; }
    if (!items.length) { setError('Your bag is empty. Add an item before checking out.'); return; }
    if (!form.name.trim() || !form.surname.trim() || !form.contact_number.trim() || (fulfillment === 'delivery' && !form.address.trim())) {
      setError('Please complete your contact details and delivery address.'); return;
    }
    setBusy(true); setError('');
    try {
      await updateCustomerProfile({ name: form.name.trim(), surname: form.surname.trim(), contact_number: form.contact_number.trim(), address: form.address.trim() });
      const order = await placeCustomerOrder({
        items: items.map((item) => ({ food_item_id: item.food.id, quantity: item.quantity, options: item.options.map((option) => option.id), ...(item.specialInstructions ? { special_instructions: item.specialInstructions } : {}) })),
        idempotencyKey,
        fulfillmentType: fulfillment,
        deliveryAddress: fulfillment === 'delivery' ? { address: form.address.trim() } : {},
        notes: form.notes.trim(),
      });
      if (closed) { setError('The restaurant is currently closed and cannot take orders right now.'); return; }
      const payment = await initializeCustomerPayment(order.order_id, cardId ?? undefined);
      if (payment.authorization_url) await WebBrowser.openBrowserAsync(payment.authorization_url);
      const verification = await verifyCustomerPayment(payment.reference);
      if (verification.status === 'success' || verification.status === 'succeeded') {
        if (saveCard) {
          try { await saveCustomerCard(payment.reference); }
          catch { Alert.alert('Payment complete', 'Your payment succeeded, but Paystack could not save this card. You can still use your account normally.'); }
        }
        clearCart();
        router.replace('/orders');
      } else {
        clearCart();
        router.replace({ pathname: '/orders', params: { payment: 'incomplete' } });
      }
    } catch (reason) {
      if (reason instanceof Error && reason.message.toLowerCase().includes('complete your profile')) {
        router.push({ pathname: '/complete-profile', params: { next: 'checkout' } });
        return;
      }
      setError(reason instanceof Error ? reason.message : 'We could not finish checkout. Your bag is still saved; please try again.');
    } finally { setBusy(false); }
  }

  const deliveryFee = fulfillment === 'delivery' ? Number(restaurant?.delivery_fee ?? 0) : 0;
  return <CustomerPage>
    <Text style={styles.kicker}>ALMOST THERE</Text><Text style={styles.title}>Checkout</Text>
    <Text style={styles.subtitle}>Your order total is checked and calculated securely by the restaurant server.</Text>
    {!profile ? <View style={styles.card}><Text style={styles.copy}>Please sign in to place your order.</Text><Link href={{ pathname: '/login', params: { next: 'checkout' } }} style={styles.link}>Sign in or create an account →</Link></View> : <>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>How would you like your order?</Text>
        <View style={styles.choiceRow}>{(['pickup', 'delivery'] as const).map((kind) => <Pressable key={kind} onPress={() => setFulfillment(kind)} style={[styles.choice, fulfillment === kind && styles.choiceActive]}><Text style={[styles.choiceText, fulfillment === kind && styles.choiceTextActive]}>{kind === 'pickup' ? 'Pickup' : 'Delivery'}</Text></Pressable>)}</View>
        <Field label="FIRST NAME" value={form.name} set={(v) => setForm({ ...form, name: v })} />
        <Field label="SURNAME" value={form.surname} set={(v) => setForm({ ...form, surname: v })} />
        <Field label="CONTACT NUMBER" value={form.contact_number} set={(v) => setForm({ ...form, contact_number: v })} keyboardType="phone-pad" />
        {fulfillment === 'delivery' && <Field label="DELIVERY ADDRESS" value={form.address} set={(v) => setForm({ ...form, address: v })} />}
        <Field label="ORDER NOTES (OPTIONAL)" value={form.notes} set={(v) => setForm({ ...form, notes: v })} multiline />
      </View>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Order summary</Text>
        {items.map((item) => <View key={item.cartLineId} style={styles.row}><Text style={styles.copy}>{item.quantity} × {item.food.name}</Text><Text style={styles.copy}>{formatCurrency((item.food.price + item.options.reduce((sum, option) => sum + option.price, 0)) * item.quantity)}</Text></View>)}
        <View style={styles.rule} /><View style={styles.row}><Text style={styles.copy}>Items</Text><Text style={styles.copy}>{formatCurrency(subtotal)}</Text></View>
        <View style={styles.row}><Text style={styles.copy}>Delivery</Text><Text style={styles.copy}>{deliveryFee ? formatCurrency(deliveryFee) : fulfillment === 'delivery' ? 'Calculated by server' : 'Free'}</Text></View>
        <Text style={styles.hint}>Paystack will confirm your payment before your order is marked paid.</Text>
        {cards.length > 0 && <View style={styles.cardPicker}>{cards.map((card) => { const active = cardId === card.id; return <Pressable key={card.id} onPress={() => setCardId(card.id)} style={[styles.cardOption, active && styles.cardOptionActive]}><Text style={[styles.copy, active && styles.cardOptionText]}>{card.brand} •••• {card.last4}{card.is_default ? ' (default)' : ''}</Text></Pressable>; })}<Text style={styles.hint}>Pay with a saved card, or leave this on your default card. New cards can be saved after a successful payment.</Text></View>}
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: saveCard }} onPress={() => setSaveCard((value) => !value)} style={styles.saveCardRow}><View style={[styles.saveCardBox, saveCard && styles.saveCardSelected]}>{saveCard ? <Text style={styles.saveCardCheck}>✓</Text> : null}</View><Text style={styles.hint}>Save this card securely with Paystack for future orders</Text></Pressable>
      </View>
    </>}
    {!!persistenceError && <Text accessibilityRole="alert" style={styles.error}>{persistenceError}</Text>}
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {closed && <Text style={styles.closedNotice}>The restaurant is closed right now — orders are paused until it reopens.</Text>}
    {items.length > 0 && profile && <Pressable disabled={busy || closed || !isHydrated} onPress={() => void submit()} style={[styles.button, (busy || closed || !isHydrated) && styles.disabled]}>{busy || !isHydrated ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{closed ? 'Restaurant closed' : 'Place order and pay'}</Text>}</Pressable>}
    <Text style={styles.secure}>Secure checkout · Card details are handled by Paystack</Text>
  </CustomerPage>;
}

function Field({ label, value, set, keyboardType, multiline }: { label: string; value: string; set: (value: string) => void; keyboardType?: 'default' | 'phone-pad'; multiline?: boolean }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput value={value} onChangeText={set} keyboardType={keyboardType} multiline={multiline} style={[styles.input, multiline && styles.multiline]} placeholder={label.toLowerCase()} placeholderTextColor="#9b9085" /></View>;
}

const styles = StyleSheet.create({
  kicker: { color: '#a44a36', fontSize: 9, letterSpacing: 1.6, fontWeight: '800' }, title: { color: '#302721', fontSize: 29, fontWeight: '900', marginTop: 4 }, subtitle: { color: '#82766c', fontSize: 12, lineHeight: 18, marginTop: 5, marginBottom: 16 },
  card: { backgroundColor: '#fff', borderColor: '#eee7de', borderWidth: 1, borderRadius: 18, padding: 16, marginBottom: 12 }, sectionTitle: { color: '#302721', fontSize: 14, fontWeight: '900', marginBottom: 10 }, choiceRow: { flexDirection: 'row', gap: 9, marginBottom: 4 }, choice: { flex: 1, borderColor: '#e5dbcf', borderWidth: 1, borderRadius: 10, minHeight: 42, alignItems: 'center', justifyContent: 'center' }, choiceActive: { borderColor: '#a74631', backgroundColor: '#fbf1eb' }, choiceText: { color: '#766a60', fontSize: 12, fontWeight: '700' }, choiceTextActive: { color: '#a74631' },
  field: { marginTop: 10 }, label: { color: '#766a60', fontSize: 9, letterSpacing: 1, fontWeight: '800', marginBottom: 5 }, input: { minHeight: 43, paddingHorizontal: 11, borderRadius: 10, borderColor: '#e5dbcf', borderWidth: 1, backgroundColor: '#fffdf9', color: '#302721', fontSize: 12 }, multiline: { minHeight: 70, paddingTop: 10, textAlignVertical: 'top' }, row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginTop: 6 }, copy: { color: '#6e6258', fontSize: 11, lineHeight: 17 }, rule: { height: 1, backgroundColor: '#eee7de', marginVertical: 11 }, hint: { color: '#83776c', fontSize: 10, lineHeight: 16, marginTop: 10 }, saveCardRow: { flexDirection: 'row', gap: 9, alignItems: 'center', marginTop: 10 }, saveCardBox: { width: 19, height: 19, borderRadius: 4, borderWidth: 1, borderColor: '#b9aa9d', alignItems: 'center', justifyContent: 'center' }, saveCardSelected: { backgroundColor: '#a74631', borderColor: '#a74631' }, saveCardCheck: { color: '#fff', fontWeight: '900', fontSize: 12 }, link: { color: '#a3422e', fontSize: 12, fontWeight: '800', marginTop: 10 }, button: { minHeight: 49, borderRadius: 12, backgroundColor: '#a74631', alignItems: 'center', justifyContent: 'center', marginTop: 4 }, disabled: { opacity: .6 }, buttonText: { color: '#fff', fontSize: 13, fontWeight: '800' }, secure: { textAlign: 'center', color: '#94877c', fontSize: 10, marginTop: 11 }, cardPicker: { marginTop: 10, gap: 6 }, cardOption: { borderWidth: 1, borderColor: '#e5dbcf', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 }, cardOptionActive: { borderColor: '#a74631', backgroundColor: '#fbf1eb' }, cardOptionText: { color: '#302721', fontWeight: '700' }, closedNotice: { color: '#8a5a2b', backgroundColor: '#f8f1e6', fontSize: 11, lineHeight: 16, padding: 11, borderRadius: 10, marginBottom: 10 }, error: { color: '#9a382b', fontSize: 11, lineHeight: 16, marginBottom: 10 },
});
