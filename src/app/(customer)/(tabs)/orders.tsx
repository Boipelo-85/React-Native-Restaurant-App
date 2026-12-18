import { Link, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';

import { CustomerPage } from '@/components/customer/CustomerPage';
import { getSignedInCustomer } from '@/services/customerAuthService';
import { cancelMyOrder, getMyOrders, type CustomerOrder } from '@/services/customerService';
import { formatCurrency } from '@/utils/formatCurrency';

export default function OrdersScreen() {
  const params = useLocalSearchParams<{ pending?: string; payment?: string }>();
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    setBusy(true); setError('');
    try { const customer = await getSignedInCustomer(); setOrders(customer ? await getMyOrders(customer.user.id) : []); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not load your orders.'); }
    finally { setBusy(false); }
  }, []);
  const [cancelling, setCancelling] = useState<string | null>(null);
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  async function cancel(order: CustomerOrder) {
    setCancelling(order.id); setError('');
    try { await cancelMyOrder(order.id); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not cancel this order.'); }
    finally { setCancelling(null); }
  }

  return <CustomerPage>
    <Text style={styles.kicker}>YOUR TABLE</Text><Text style={styles.title}>Order history</Text>
    {params.pending === '1' && <Text style={styles.notice}>Payment is still processing. Your order will update once Paystack confirms it.</Text>}
    {params.payment === 'incomplete' && <Text style={styles.notice}>That payment did not complete. The order is saved as unpaid; you can start a fresh order from the menu.</Text>}
    {busy ? <ActivityIndicator color="#a74631" style={styles.spinner} /> : error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : orders.length === 0 ? <View style={styles.empty}><Text style={styles.emptyTitle}>No orders yet</Text><Text style={styles.copy}>Your orders will appear here after checkout.</Text><Link href="/explore" style={styles.link}>Explore the menu →</Link></View> : orders.map((order) => <View key={order.id} style={styles.card}>
      <View style={styles.heading}><View><Text style={styles.orderNo}>Order #{order.order_number}</Text><Text style={styles.date}>{new Date(order.created_at).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })}</Text></View><View style={styles.badges}><Text style={styles.status}>{pretty(order.status)}</Text><Text style={styles.payStatus}>{pretty(order.payment_status)}</Text></View></View>
      <View style={styles.rule} />
      {(order.order_items ?? []).map((item) => <View key={item.id} style={styles.item}><Text style={styles.copy}>{item.quantity} × {item.item_name}</Text><Text style={styles.copy}>{formatCurrency(Number(item.line_total))}</Text>{!!item.options_snapshot?.length && <Text style={styles.options}>{item.options_snapshot.map((option) => option.name).join(' · ')}</Text>}</View>)}
      <View style={styles.rule} /><View style={styles.heading}><Text style={styles.copy}>{order.fulfillment_type === 'delivery' ? 'Delivery' : 'Pickup'}</Text><Text style={styles.total}>{formatCurrency(Number(order.total), order.currency || 'ZAR')}</Text></View>
      {!!order.delivery_address?.address && <Text style={styles.options}>{order.delivery_address.address}</Text>}
      {order.status === 'pending' && order.payment_status === 'pending' && <Pressable disabled={cancelling === order.id} onPress={() => void cancel(order)} style={styles.cancelButton}><Text style={styles.cancelText}>{cancelling === order.id ? 'Cancelling…' : 'Cancel this order'}</Text></Pressable>}
    </View>)}
  </CustomerPage>;
}

const pretty = (value: string) => value.replaceAll('_', ' ').replace(/\b\w/g, (character) => character.toUpperCase());
const styles = StyleSheet.create({ kicker: { color: '#a44a36', fontSize: 9, letterSpacing: 1.6, fontWeight: '800' }, title: { color: '#302721', fontSize: 29, fontWeight: '900', marginTop: 4, marginBottom: 15 }, spinner: { marginTop: 38 }, empty: { backgroundColor: '#fff', width: '100%', borderRadius: 17, padding: 24, alignItems: 'center' }, emptyTitle: { color: '#302721', fontSize: 16, fontWeight: '900' }, copy: { color: '#71665d', fontSize: 11, lineHeight: 17 }, link: { color: '#a3422e', fontSize: 11, fontWeight: '800', marginTop: 11 }, card: { width: '100%', backgroundColor: '#fff', borderColor: '#eee7de', borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 11 }, heading: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }, orderNo: { color: '#302721', fontSize: 13, fontWeight: '900' }, date: { color: '#95897e', fontSize: 9, marginTop: 3 }, badges: { alignItems: 'flex-end', gap: 4 }, status: { color: '#a3422e', backgroundColor: '#fbf1eb', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, fontSize: 9, fontWeight: '800' }, payStatus: { color: '#766a60', fontSize: 9 }, rule: { height: 1, backgroundColor: '#eee7de', marginVertical: 10 }, item: { marginTop: 5 }, options: { color: '#94877c', fontSize: 9, marginTop: 2 }, total: { color: '#302721', fontSize: 13, fontWeight: '900' }, notice: { backgroundColor: '#f8f1e6', color: '#7c633b', fontSize: 11, lineHeight: 16, padding: 11, borderRadius: 10, marginBottom: 12 }, error: { color: '#9a382b', fontSize: 11 }, cancelButton: { alignSelf: 'flex-start', marginTop: 10, paddingVertical: 4 }, cancelText: { color: '#8a4436', fontSize: 10, fontWeight: '800' } });
