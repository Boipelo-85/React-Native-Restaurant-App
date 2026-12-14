import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';

import { CustomerPage } from '@/components/customer/CustomerPage';
import { FoodCard } from '@/components/customer/FoodCard';
import { getCategories, getMenuItems, getRestaurantInfo, type RestaurantInfo } from '@/services/customerService';
import type { Category } from '@/types/category';
import type { Food } from '@/types/food';

export default function HomeScreen() {
  const [restaurant, setRestaurant] = useState<RestaurantInfo | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [foods, setFoods] = useState<Food[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [restaurantInfo, categoryRows, foodRows] = await Promise.all([getRestaurantInfo(), getCategories(), getMenuItems()]);
      setRestaurant(restaurantInfo);
      setCategories(categoryRows);
      setFoods(foodRows);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'We could not load the menu. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  return (
    <CustomerPage restaurantName={restaurant?.name}>
      <View style={styles.hero}>
        <View style={styles.heroContent}>
          <Text style={styles.eyebrow}>MADE FRESH, JUST FOR YOU</Text>
          <Text style={styles.heroTitle}>Good food.{ '\n' }Good mood.</Text>
          <Text style={styles.heroCopy}>{restaurant?.description || 'Big flavour, made fresh and served with a little extra love.'}</Text>
          <Link href="/explore" asChild>
            <Pressable style={styles.heroButton}><Text style={styles.heroButtonText}>Explore the menu <Text>→</Text></Text></Pressable>
          </Link>
        </View>
        <View style={styles.heroArt}><Text style={styles.heroEmoji}>🍔</Text><Text style={styles.heroArtLabel}>FRESH FROM OUR KITCHEN</Text></View>
        <View style={styles.heroDot} />
      </View>

      {restaurant && <View style={[styles.statusBanner, !restaurant.is_open && styles.closedBanner]}>
        <View style={[styles.statusDot, !restaurant.is_open && styles.closedDot]} />
        <Text style={styles.statusText}>{restaurant.is_open ? 'We’re open and taking orders' : 'The kitchen is closed right now'}</Text>
        {restaurant.delivery_fee > 0 && <Text style={styles.deliveryText}>Delivery {formatFee(restaurant.delivery_fee)}</Text>}
      </View>}

      <View style={styles.sectionHeading}>
        <View><Text style={styles.kicker}>WHAT ARE YOU CRAVING?</Text><Text style={styles.heading}>Find your favourite</Text></View>
        <Link href="/explore" style={styles.textLink}>Full menu →</Link>
      </View>
      <View style={styles.categoryGrid}>
        {categories.slice(0, 4).map((category, index) => (
          <Link key={category.id} href={{ pathname: '/explore', params: { category: category.id } }} asChild>
            <Pressable style={[styles.categoryTile, index % 2 === 1 && styles.categoryAlt]}>
              <Text style={styles.categoryEmoji}>{categoryEmoji(index)}</Text>
              <Text style={styles.categoryName}>{category.name}</Text>
              <Text style={styles.categoryArrow}>↗</Text>
            </Pressable>
          </Link>
        ))}
      </View>

      <View style={styles.sectionHeading}>
        <View><Text style={styles.kicker}>A FEW LOCAL FAVOURITES</Text><Text style={styles.heading}>Popular right now</Text></View>
        <Link href="/explore" style={styles.textLink}>See all →</Link>
      </View>

      {loading ? <View style={styles.state}><ActivityIndicator color="#aa462f" /><Text style={styles.stateText}>Getting the kitchen ready…</Text></View> : null}
      {error ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text><Pressable onPress={() => void load()}><Text style={styles.retry}>Try again</Text></Pressable></View> : null}
      {!loading && !error && foods.length === 0 ? <View style={styles.emptyBox}><Text style={styles.emptyTitle}>The menu is being refreshed.</Text><Text style={styles.stateText}>Please check back in a moment.</Text></View> : null}
      {foods.slice(0, 4).map((food) => <FoodCard key={food.id} food={food} />)}
      <Link href="/orders" asChild>
        <Pressable style={styles.orderLink}><Text style={styles.orderLinkIcon}>⌁</Text><View style={{ flex: 1 }}><Text style={styles.orderLinkTitle}>Already ordered?</Text><Text style={styles.orderLinkCopy}>Follow your order from kitchen to doorstep.</Text></View><Text style={styles.orderArrow}>→</Text></Pressable>
      </Link>
    </CustomerPage>
  );
}

function categoryEmoji(index: number) { return ['🍔', '🍗', '🍟', '🥤', '🍰', '🧂'][index % 6]; }
function formatFee(amount: number) { return `R${Number(amount).toFixed(2)}`; }

const styles = StyleSheet.create({
  hero: { minHeight: 246, overflow: 'hidden', backgroundColor: '#412a22', borderRadius: 24, padding: 24, flexDirection: 'row', alignItems: 'center', marginBottom: 17, position: 'relative' },
  heroContent: { flex: 1, maxWidth: 430, zIndex: 1 },
  eyebrow: { color: '#e9b797', fontSize: 9, letterSpacing: 2, fontWeight: '800' },
  heroTitle: { color: '#fffaf4', fontSize: 35, lineHeight: 38, fontWeight: '900', marginTop: 10 },
  heroCopy: { color: '#e5d5c9', fontSize: 12, lineHeight: 18, maxWidth: 280, marginTop: 8 },
  heroButton: { alignSelf: 'flex-start', borderRadius: 22, backgroundColor: '#e5a17c', paddingHorizontal: 16, paddingVertical: 11, marginTop: 16 },
  heroButtonText: { color: '#3d271f', fontWeight: '800', fontSize: 12 },
  heroArt: { width: 158, height: 158, borderRadius: 80, backgroundColor: '#684133', justifyContent: 'center', alignItems: 'center', marginLeft: 12 },
  heroEmoji: { fontSize: 70 },
  heroArtLabel: { color: '#f0c0a4', fontSize: 7, letterSpacing: 1, fontWeight: '800', marginTop: 4 },
  heroDot: { position: 'absolute', width: 185, height: 185, right: -70, top: -82, borderRadius: 100, borderWidth: 1, borderColor: '#8b6253', opacity: 0.6 },
  statusBanner: { minHeight: 44, backgroundColor: '#edf2e9', borderRadius: 12, paddingHorizontal: 13, marginBottom: 28, flexDirection: 'row', alignItems: 'center', gap: 8 },
  closedBanner: { backgroundColor: '#f5ece7' },
  statusDot: { width: 8, height: 8, borderRadius: 5, backgroundColor: '#668154' },
  closedDot: { backgroundColor: '#aa462f' },
  statusText: { color: '#4e6540', fontSize: 11, fontWeight: '700', flex: 1 },
  deliveryText: { color: '#7f7064', fontSize: 10 },
  sectionHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 7, marginBottom: 13 },
  kicker: { color: '#a44a36', fontSize: 8, letterSpacing: 1.5, fontWeight: '800' },
  heading: { color: '#302721', fontSize: 22, lineHeight: 28, fontWeight: '900', marginTop: 3 },
  textLink: { color: '#a3422e', fontSize: 11, fontWeight: '800', paddingBottom: 4 },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 25 },
  categoryTile: { flexBasis: '48%', flexGrow: 1, minHeight: 82, borderRadius: 16, backgroundColor: '#f0e4d4', padding: 13, justifyContent: 'center' },
  categoryAlt: { backgroundColor: '#e7ede2' },
  categoryEmoji: { fontSize: 21 },
  categoryName: { color: '#342b24', fontSize: 12, fontWeight: '800', marginTop: 5 },
  categoryArrow: { position: 'absolute', right: 13, top: 12, color: '#9b715b', fontSize: 14 },
  state: { paddingVertical: 30, alignItems: 'center', gap: 10 },
  stateText: { color: '#82766c', fontSize: 12, lineHeight: 18 },
  errorBox: { padding: 16, borderRadius: 14, backgroundColor: '#f6ebe6', marginBottom: 14 },
  errorText: { color: '#8f3829', fontSize: 12, lineHeight: 18 },
  retry: { color: '#a3422e', fontWeight: '800', marginTop: 9, fontSize: 12 },
  emptyBox: { padding: 18, borderRadius: 14, backgroundColor: '#fff', marginBottom: 16 },
  emptyTitle: { color: '#302721', fontSize: 14, fontWeight: '800', marginBottom: 4 },
  orderLink: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#eee7de', marginTop: 5 },
  orderLinkIcon: { width: 36, height: 36, borderRadius: 12, textAlign: 'center', textAlignVertical: 'center', backgroundColor: '#f1e5d8', color: '#a3422e', fontSize: 23 },
  orderLinkTitle: { color: '#302721', fontSize: 12, fontWeight: '800' },
  orderLinkCopy: { color: '#82766c', fontSize: 10, marginTop: 3 },
  orderArrow: { color: '#a3422e', fontSize: 18, fontWeight: '800' },
});
