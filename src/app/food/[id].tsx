import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';

import { CustomerPage } from '@/components/customer/CustomerPage';
import { useCart } from '@/store/cart-context';
import { getFoodOptions, getMenuItems } from '@/services/customerService';
import type { Food } from '@/types/food';
import type { FoodOptionGroup } from '@/types/menu-options';
import { formatCurrency } from '@/utils/formatCurrency';

export default function FoodDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { addItem } = useCart();
  const [food, setFood] = useState<Food | null>(null);
  const [groups, setGroups] = useState<FoodOptionGroup[]>([]);
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [instructions, setInstructions] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [added, setAdded] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([getMenuItems(), getFoodOptions(id)]).then(([items, options]) => {
      if (!active) return;
      setFood(items.find((item) => item.id === id) ?? null);
      setGroups(options);
    }).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Dish details could not be loaded.'))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const chosen = useMemo(() => groups.flatMap((group) => group.options.filter((option) => (selected[group.id] ?? []).includes(option.id))), [groups, selected]);
  const total = food ? (food.price + chosen.reduce((sum, option) => sum + option.price, 0)) * quantity : 0;

  function toggle(group: FoodOptionGroup, optionId: string) {
    setSelected((current) => {
      const existing = current[group.id] ?? [];
      if (existing.includes(optionId)) return { ...current, [group.id]: existing.filter((idValue) => idValue !== optionId) };
      if (group.max_select === 1) return { ...current, [group.id]: [optionId] };
      if (existing.length >= group.max_select) return current;
      return { ...current, [group.id]: [...existing, optionId] };
    });
    setAdded(false);
  }

  function addToCart() {
    if (!food) return;
    const missing = groups.find((group) => (selected[group.id] ?? []).length < (group.required ? Math.max(1, group.min_select) : group.min_select));
    if (missing) { setError(`Choose ${missing.required ? 'at least one' : `at least ${missing.min_select}`} option for ${missing.name}.`); return; }
    setError('');
    addItem(food, chosen, quantity, instructions);
    setAdded(true);
  }

  return (
    <CustomerPage>
      <Pressable onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>←  Back to menu</Text></Pressable>
      {loading && <View style={styles.state}><ActivityIndicator color="#a3422e" /><Text style={styles.stateText}>Loading dish…</Text></View>}
      {!loading && !food && <View style={styles.empty}><Text style={styles.title}>Dish unavailable</Text><Text style={styles.stateText}>This item is no longer on the menu.</Text></View>}
      {!!error && <View style={styles.error}><Text style={styles.errorText}>{error}</Text></View>}
      {food && !food.available && <View style={styles.empty}><Text style={styles.title}>Sold out</Text><Text style={styles.stateText}>{food.name} is currently unavailable. Please check back later.</Text></View>}
      {food && food.available && <>
        <View style={styles.heroArt}>{food.imageUrl ? <Image source={{ uri: food.imageUrl }} style={styles.heroImage} contentFit="cover" transition={180} /> : <><Text style={styles.heroEmoji}>🍽️</Text><Text style={styles.heroLabel}>FRESHLY PREPARED</Text></>}</View>
        <Text style={styles.name}>{food.name}</Text>
        <Text style={styles.price}>{formatCurrency(food.price)}</Text>
        {!!food.description && <Text style={styles.description}>{food.description}</Text>}

        {groups.map((group) => {
          const requiredCount = group.required ? Math.max(1, group.min_select) : group.min_select;
          const selectedCount = (selected[group.id] ?? []).length;
          return <View key={group.id} style={styles.group}>
            <View style={styles.groupHeading}><View style={{ flex: 1 }}><Text style={styles.groupName}>{group.name}</Text><Text style={styles.groupRule}>{requiredCount ? `Choose ${requiredCount === 1 ? 'at least 1' : `at least ${requiredCount}`}` : 'Optional'} · up to {group.max_select}</Text></View><Text style={styles.groupCount}>{selectedCount}/{group.max_select}</Text></View>
            {group.options.map((option) => {
              const active = (selected[group.id] ?? []).includes(option.id);
              return <Pressable key={option.id} onPress={() => toggle(group, option.id)} style={styles.optionRow} accessibilityRole="checkbox" accessibilityState={{ checked: active }}>
                <View style={[styles.check, active && styles.checkActive]}>{active && <Text style={styles.checkMark}>✓</Text>}</View>
                <Text style={styles.optionName}>{option.name}</Text>
                <Text style={styles.optionPrice}>{option.price ? `+${formatCurrency(option.price)}` : 'Included'}</Text>
              </Pressable>;
            })}
          </View>;
        })}

        <Text style={styles.fieldLabel}>Anything else we should know?</Text>
        <TextInput value={instructions} onChangeText={setInstructions} placeholder="Special instructions (optional)" placeholderTextColor="#9b9085" multiline maxLength={500} style={styles.notes} accessibilityLabel="Special instructions" />
        <View style={styles.addRow}>
          <View style={styles.quantity}><Pressable onPress={() => setQuantity(Math.max(1, quantity - 1))} style={styles.quantityButton} accessibilityLabel="Decrease quantity"><Text style={styles.quantitySymbol}>−</Text></Pressable><Text style={styles.quantityNumber}>{quantity}</Text><Pressable onPress={() => setQuantity(Math.min(20, quantity + 1))} style={styles.quantityButton} accessibilityLabel="Increase quantity"><Text style={styles.quantitySymbol}>+</Text></Pressable></View>
          <Pressable onPress={addToCart} style={styles.addButton}><Text style={styles.addText}>{added ? 'Added to bag ✓' : `Add to bag · ${formatCurrency(total)}`}</Text></Pressable>
        </View>
        {added && <Pressable onPress={() => router.push('/cart')} style={styles.viewBag}><Text style={styles.viewBagText}>View your bag →</Text></Pressable>}
      </>}
    </CustomerPage>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: 'flex-start', paddingVertical: 4, marginBottom: 12 },
  backText: { color: '#a3422e', fontSize: 12, fontWeight: '800' },
  heroArt: { height: 180, borderRadius: 22, backgroundColor: '#eee2d3', justifyContent: 'center', alignItems: 'center', marginBottom: 20, overflow: 'hidden' },
  heroImage: { width: '100%', height: '100%' },
  heroEmoji: { fontSize: 64 },
  heroLabel: { color: '#856b56', fontSize: 8, letterSpacing: 1.7, fontWeight: '800', marginTop: 5 },
  name: { color: '#302721', fontSize: 27, lineHeight: 33, fontWeight: '900' },
  title: { color: '#302721', fontSize: 21, fontWeight: '900' },
  price: { color: '#a3422e', fontSize: 17, fontWeight: '800', marginTop: 4 },
  description: { color: '#82766c', fontSize: 13, lineHeight: 20, marginTop: 7, marginBottom: 11 },
  group: { borderRadius: 16, backgroundColor: '#fff', borderWidth: 1, borderColor: '#eee7de', paddingHorizontal: 14, paddingTop: 14, marginTop: 12 },
  groupHeading: { flexDirection: 'row', alignItems: 'center', marginBottom: 7 },
  groupName: { color: '#302721', fontSize: 14, fontWeight: '800' },
  groupRule: { color: '#8a7e72', fontSize: 10, marginTop: 3 },
  groupCount: { color: '#aa4934', fontSize: 10, fontWeight: '800' },
  optionRow: { minHeight: 43, borderTopWidth: 1, borderTopColor: '#f0ebe5', flexDirection: 'row', alignItems: 'center', gap: 10 },
  check: { width: 18, height: 18, borderRadius: 6, borderWidth: 1, borderColor: '#cbbdae', alignItems: 'center', justifyContent: 'center' },
  checkActive: { backgroundColor: '#a74631', borderColor: '#a74631' },
  checkMark: { color: '#fff', fontSize: 11, fontWeight: '900' },
  optionName: { flex: 1, color: '#4b4038', fontSize: 12 },
  optionPrice: { color: '#82766c', fontSize: 10 },
  fieldLabel: { color: '#302721', fontSize: 12, fontWeight: '800', marginTop: 18, marginBottom: 7 },
  notes: { minHeight: 80, textAlignVertical: 'top', backgroundColor: '#fff', borderColor: '#e9e0d6', borderWidth: 1, borderRadius: 12, color: '#302721', padding: 12, fontSize: 12 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  quantity: { height: 48, flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderColor: '#e9e0d6', borderWidth: 1, borderRadius: 12 },
  quantityButton: { width: 39, height: 46, alignItems: 'center', justifyContent: 'center' },
  quantitySymbol: { color: '#a3422e', fontSize: 21, fontWeight: '700' },
  quantityNumber: { width: 22, textAlign: 'center', color: '#302721', fontWeight: '800', fontSize: 13 },
  addButton: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#a74631', paddingHorizontal: 8 },
  addText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  viewBag: { padding: 12, alignItems: 'center' },
  viewBagText: { color: '#a3422e', fontSize: 12, fontWeight: '800' },
  state: { padding: 35, alignItems: 'center', gap: 10 },
  stateText: { color: '#82766c', fontSize: 12, lineHeight: 18, marginTop: 5 },
  empty: { paddingVertical: 50, alignItems: 'center' },
  error: { backgroundColor: '#f6ebe6', padding: 12, borderRadius: 10, marginBottom: 10 },
  errorText: { color: '#8f3829', fontSize: 11 },
});
