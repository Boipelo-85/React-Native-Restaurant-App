import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';

import { CustomerPage } from '@/components/customer/CustomerPage';
import { FoodCard } from '@/components/customer/FoodCard';
import { getCategories, getMenuItems, getRestaurantInfo, type RestaurantInfo } from '@/services/customerService';
import type { Category } from '@/types/category';
import type { Food } from '@/types/food';

export default function ExploreScreen() {
  const params = useLocalSearchParams<{ category?: string }>();
  const [restaurant, setRestaurant] = useState<RestaurantInfo | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [foods, setFoods] = useState<Food[]>([]);
  const [categoryId, setCategoryId] = useState(typeof params.category === 'string' ? params.category : 'all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (typeof params.category === 'string') setCategoryId(params.category);
  }, [params.category]);

  useEffect(() => {
    let mounted = true;
    Promise.all([getRestaurantInfo(), getCategories(), getMenuItems()])
      .then(([info, categoryRows, menuRows]) => {
        if (!mounted) return;
        setRestaurant(info);
        setCategories(categoryRows);
        setFoods(menuRows);
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Menu could not be loaded.'))
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  const filtered = useMemo(() => foods.filter((food) => {
    const matchesCategory = categoryId === 'all' || food.categoryId === categoryId;
    const query = search.trim().toLowerCase();
    return matchesCategory && (!query || `${food.name} ${food.description ?? ''}`.toLowerCase().includes(query));
  }), [foods, categoryId, search]);

  return (
    <CustomerPage restaurantName={restaurant?.name}>
      <Text style={styles.kicker}>FROM OUR KITCHEN</Text>
      <Text style={styles.title}>The menu</Text>
      <Text style={styles.subtitle}>Cooked fresh. Packed with flavour. Pick your next favourite.</Text>

      <View style={styles.searchBox}>
        <Text style={styles.searchIcon}>⌕</Text>
        <TextInput value={search} onChangeText={setSearch} placeholder="Search dishes" placeholderTextColor="#9b9085" style={styles.search} returnKeyType="search" accessibilityLabel="Search menu" />
        {!!search && <Pressable onPress={() => setSearch('')} accessibilityRole="button"><Text style={styles.clear}>Clear</Text></Pressable>}
      </View>

      <View style={styles.chipScroller}>
        <Pressable onPress={() => setCategoryId('all')} style={[styles.chip, categoryId === 'all' && styles.chipSelected]}><Text style={[styles.chipText, categoryId === 'all' && styles.chipTextSelected]}>Everything</Text></Pressable>
        {categories.map((category) => (
          <Pressable key={category.id} onPress={() => setCategoryId(category.id)} style={[styles.chip, categoryId === category.id && styles.chipSelected]}>
            <Text style={[styles.chipText, categoryId === category.id && styles.chipTextSelected]}>{category.name}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.resultHeading}><Text style={styles.resultText}>{filtered.length} {filtered.length === 1 ? 'dish' : 'dishes'}</Text><Text style={styles.resultNote}>Prices in ZAR</Text></View>
      {loading ? <View style={styles.state}><ActivityIndicator color="#aa462f" /><Text style={styles.stateText}>Loading the menu…</Text></View> : null}
      {!!error && <View style={styles.error}><Text style={styles.errorText}>{error}</Text></View>}
      {!loading && !error && filtered.length === 0 && <View style={styles.empty}><Text style={styles.emptyTitle}>No dishes found</Text><Text style={styles.stateText}>Try another search or category.</Text></View>}
      {filtered.map((food) => <FoodCard food={food} key={food.id} />)}
    </CustomerPage>
  );
}

const styles = StyleSheet.create({
  kicker: { color: '#a44a36', fontSize: 9, letterSpacing: 1.6, fontWeight: '800' },
  title: { color: '#302721', fontSize: 30, lineHeight: 36, fontWeight: '900', marginTop: 4 },
  subtitle: { color: '#82766c', fontSize: 12, lineHeight: 19, marginTop: 5, marginBottom: 18 },
  searchBox: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#fff', borderRadius: 13, borderColor: '#e9e0d6', borderWidth: 1, paddingHorizontal: 13 },
  searchIcon: { color: '#a3422e', fontSize: 25, lineHeight: 28 },
  search: { flex: 1, color: '#302721', fontSize: 13, paddingVertical: 0, outlineStyle: 'none' as never },
  clear: { color: '#a3422e', fontSize: 11, fontWeight: '800' },
  chipScroller: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14, marginBottom: 18 },
  chip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 20, backgroundColor: '#f0e9df' },
  chipSelected: { backgroundColor: '#392820' },
  chipText: { color: '#6e6258', fontSize: 10, fontWeight: '700' },
  chipTextSelected: { color: '#fffaf4' },
  resultHeading: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  resultText: { color: '#302721', fontSize: 12, fontWeight: '800' },
  resultNote: { color: '#95897e', fontSize: 10 },
  state: { paddingVertical: 35, alignItems: 'center', gap: 10 },
  stateText: { color: '#82766c', fontSize: 12 },
  error: { padding: 15, backgroundColor: '#f6ebe6', borderRadius: 12 },
  errorText: { color: '#8f3829', fontSize: 12 },
  empty: { padding: 20, backgroundColor: '#fff', borderRadius: 16, alignItems: 'center', marginTop: 8 },
  emptyTitle: { color: '#302721', fontSize: 15, fontWeight: '800', marginBottom: 5 },
});
