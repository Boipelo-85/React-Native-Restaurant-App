import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';

import { useCart } from '@/store/cart-context';

export function CustomerHeader({ restaurantName = 'Fork & Flame' }: { restaurantName?: string }) {
  const { itemCount } = useCart();
  return (
    <View style={styles.row}>
      <Link href="/" asChild>
        <Pressable style={styles.brand} accessibilityRole="link" accessibilityLabel="Go to home">
          <View style={styles.logo}><Text style={styles.logoText}>F</Text></View>
          <View>
            <Text style={styles.name}>{restaurantName}</Text>
            <Text style={styles.tagline}>KITCHEN & GRILL</Text>
          </View>
        </Pressable>
      </Link>
      <View style={styles.actions}>
        <Link href="/account" asChild>
          <Pressable style={styles.iconButton} accessibilityRole="link" accessibilityLabel="Account">
            <Text style={styles.icon}>♙</Text>
          </Pressable>
        </Link>
        <Link href="/cart" asChild>
          <Pressable style={styles.cartButton} accessibilityRole="link" accessibilityLabel={`Cart, ${itemCount} items`}>
            <Text style={styles.cartText}>Bag</Text>
            {itemCount > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{itemCount}</Text></View>}
          </Pressable>
        </Link>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#eee7de', paddingHorizontal: 20, backgroundColor: '#fffdf9' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  logo: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#ae4933', justifyContent: 'center', alignItems: 'center' },
  logoText: { color: 'white', fontSize: 23, fontWeight: '800' },
  name: { color: '#302721', fontSize: 15, fontWeight: '800' },
  tagline: { color: '#917f70', fontSize: 8, letterSpacing: 1.4, marginTop: 2 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  iconButton: { width: 39, height: 39, alignItems: 'center', justifyContent: 'center', borderRadius: 20, backgroundColor: '#f6f1ea' },
  icon: { color: '#55463b', fontSize: 23 },
  cartButton: { minHeight: 39, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#302721', paddingHorizontal: 14, borderRadius: 20 },
  cartText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  badge: { minWidth: 19, height: 19, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, backgroundColor: '#dc9875' },
  badgeText: { color: '#302721', fontWeight: '800', fontSize: 10 },
});
