import { Link } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { AppText as Text } from '@/components/common/AppText';

import { CustomerPage } from '@/components/customer/CustomerPage';
import { useCart } from '@/store/cart-context';
import { formatCurrency } from '@/utils/formatCurrency';

export default function CartScreen() {
  const { items, subtotal, setQuantity, removeItem, isHydrated, persistenceError } = useCart();
  return (
    <CustomerPage>
      <Text style={styles.kicker}>YOUR ORDER</Text>
      <Text style={styles.title}>Your bag</Text>
      <Text style={styles.subtitle}>Review your picks before you check out.</Text>
      {!!persistenceError && <Text accessibilityRole="alert" style={styles.storageError}>{persistenceError}</Text>}

      {!isHydrated ? (
        <ActivityIndicator color="#a74631" style={{ marginTop: 28 }} />
      ) : items.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>🛍️</Text>
          <Text style={styles.emptyTitle}>Your bag is waiting</Text>
          <Text style={styles.emptyCopy}>Add something delicious from the menu to get started.</Text>
          <Link href="/explore" asChild><Pressable style={styles.primary}><Text style={styles.primaryText}>Browse the menu</Text></Pressable></Link>
        </View>
      ) : <>
        {items.map((item) => {
          const unit = item.food.price + item.options.reduce((sum, option) => sum + option.price, 0);
          return <View style={styles.item} key={item.cartLineId}>
            <View style={styles.art}>
              {item.food.imageUrl
                ? <Image source={{ uri: item.food.imageUrl }} style={styles.artImage} contentFit="cover" transition={180} accessibilityLabel={`${item.food.name} photo`} />
                : <Text style={styles.artEmoji}>🍽️</Text>}
            </View>
            <View style={styles.itemDetails}>
              <View style={styles.itemHeading}><Text style={styles.itemName}>{item.food.name}</Text><Text style={styles.itemPrice}>{formatCurrency(unit * item.quantity)}</Text></View>
              {!!item.options.length && <Text style={styles.optionText}>{item.options.map((option) => option.name).join(' · ')}</Text>}
              {!!item.specialInstructions && <Text numberOfLines={2} style={styles.optionText}>Note: {item.specialInstructions}</Text>}
              <View style={styles.itemBottom}>
                <View style={styles.quantity}>
                  <Pressable onPress={() => setQuantity(item.cartLineId, item.quantity - 1)} style={styles.quantityButton} accessibilityLabel="Decrease quantity"><Text style={styles.quantitySymbol}>−</Text></Pressable>
                  <Text style={styles.quantityNumber}>{item.quantity}</Text>
                  <Pressable onPress={() => setQuantity(item.cartLineId, item.quantity + 1)} style={styles.quantityButton} accessibilityLabel="Increase quantity"><Text style={styles.quantitySymbol}>+</Text></Pressable>
                </View>
                <Pressable onPress={() => removeItem(item.cartLineId)} accessibilityRole="button"><Text style={styles.remove}>Remove</Text></Pressable>
              </View>
            </View>
          </View>;
        })}

        <View style={styles.summary}>
          <View style={styles.summaryRow}><Text style={styles.summaryLabel}>Food subtotal</Text><Text style={styles.summaryValue}>{formatCurrency(subtotal)}</Text></View>
          <Text style={styles.deliveryNote}>Delivery fee is calculated at checkout.</Text>
          <View style={styles.divider} />
          <View style={styles.summaryRow}><Text style={styles.totalLabel}>Subtotal</Text><Text style={styles.totalValue}>{formatCurrency(subtotal)}</Text></View>
          <Link href="/checkout" asChild><Pressable style={styles.primary}><Text style={styles.primaryText}>Continue to checkout <Text>→</Text></Text></Pressable></Link>
        </View>
      </>}
    </CustomerPage>
  );
}

const styles = StyleSheet.create({
  kicker: { color: '#a44a36', fontSize: 9, letterSpacing: 1.6, fontWeight: '800' },
  title: { color: '#302721', fontSize: 29, lineHeight: 36, fontWeight: '900', marginTop: 3 },
  subtitle: { color: '#82766c', fontSize: 12, marginTop: 5, marginBottom: 18 },
  storageError: { color: '#9a382b', backgroundColor: '#fff0ef', fontSize: 11, lineHeight: 16, padding: 10, borderRadius: 9, marginBottom: 12 },
  empty: { alignItems: 'center', borderRadius: 20, backgroundColor: '#fff', padding: 28, marginTop: 12 },
  emptyIcon: { fontSize: 42, marginBottom: 11 },
  emptyTitle: { color: '#302721', fontSize: 18, fontWeight: '900' },
  emptyCopy: { color: '#82766c', fontSize: 12, lineHeight: 19, textAlign: 'center', marginTop: 6, maxWidth: 250 },
  item: { backgroundColor: '#fff', borderRadius: 17, borderWidth: 1, borderColor: '#eee7de', padding: 12, marginBottom: 11, flexDirection: 'row', gap: 12 },
  art: { width: 66, height: 66, borderRadius: 13, backgroundColor: '#eee2d3', justifyContent: 'center', alignItems: 'center' },
  artImage: { width: '100%', height: '100%', borderRadius: 13 },
  artEmoji: { fontSize: 29 },
  itemDetails: { flex: 1 },
  itemHeading: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  itemName: { color: '#302721', fontSize: 13, fontWeight: '800', flex: 1 },
  itemPrice: { color: '#a3422e', fontSize: 12, fontWeight: '800' },
  optionText: { color: '#82766c', fontSize: 10, lineHeight: 15, marginTop: 4 },
  itemBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 9 },
  quantity: { height: 31, flexDirection: 'row', alignItems: 'center', backgroundColor: '#fbf8f3', borderRadius: 9 },
  quantityButton: { width: 31, height: 30, alignItems: 'center', justifyContent: 'center' },
  quantitySymbol: { color: '#a3422e', fontSize: 17, fontWeight: '700' },
  quantityNumber: { color: '#302721', minWidth: 18, textAlign: 'center', fontWeight: '800', fontSize: 11 },
  remove: { color: '#a3422e', fontSize: 10, fontWeight: '700', padding: 5 },
  summary: { backgroundColor: '#fff', borderRadius: 17, borderWidth: 1, borderColor: '#eee7de', padding: 16, marginTop: 6 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryLabel: { color: '#6e6258', fontSize: 12 },
  summaryValue: { color: '#302721', fontSize: 12, fontWeight: '700' },
  deliveryNote: { color: '#95897e', fontSize: 10, marginTop: 5 },
  divider: { height: 1, backgroundColor: '#eee7de', marginVertical: 13 },
  totalLabel: { color: '#302721', fontSize: 13, fontWeight: '800' },
  totalValue: { color: '#302721', fontSize: 14, fontWeight: '900' },
  primary: { minHeight: 48, backgroundColor: '#a74631', alignItems: 'center', justifyContent: 'center', borderRadius: 12, marginTop: 15, paddingHorizontal: 12 },
  primaryText: { color: '#fff', fontSize: 12, fontWeight: '800' },
});
