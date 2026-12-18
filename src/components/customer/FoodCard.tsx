import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';

import type { Food } from '@/types/food';
import { formatCurrency } from '@/utils/formatCurrency';

export function FoodCard({ food }: { food: Food }) {
  const body = (
    <>
      {food.imageUrl ? (
        <Image source={{ uri: food.imageUrl }} style={[styles.image, !food.available && styles.dimmed]} contentFit="cover" transition={180} />
      ) : (
        <View style={[styles.art, !food.available && styles.dimmed]}><Text style={styles.artEmoji}>🍽️</Text><Text style={styles.artName}>{food.name}</Text></View>
      )}
      <View style={styles.body}>
        <View style={styles.titleRow}><Text numberOfLines={1} style={[styles.name, !food.available && styles.muted]}>{food.name}</Text><Text style={[styles.price, !food.available && styles.muted]}>{formatCurrency(food.price)}</Text></View>
        {!!food.description && <Text numberOfLines={2} style={[styles.description, !food.available && styles.muted]}>{food.description}</Text>}
        {food.available
          ? <Text style={styles.add}>View & customize <Text style={styles.arrow}>→</Text></Text>
          : <Text style={styles.soldOut}>Sold out</Text>}
      </View>
    </>
  );
  if (!food.available) {
    return <View style={[styles.card, styles.cardSoldOut]} accessibilityLabel={`${food.name}, sold out`}>{body}</View>;
  }
  return (
    <Link href={{ pathname: '/food/[id]', params: { id: food.id } }} asChild>
      <Pressable style={({ pressed }) => [styles.card, pressed && styles.pressed]} accessibilityRole="link">
        {body}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: '#eee7de', marginBottom: 14, flexDirection: 'row', minHeight: 138 },
  cardSoldOut: { opacity: 0.72 },
  pressed: { opacity: 0.84, transform: [{ scale: 0.995 }] },
  image: { width: 126, minHeight: 138, backgroundColor: '#eadcc9' },
  art: { width: 126, minHeight: 138, backgroundColor: '#eadcc9', justifyContent: 'center', alignItems: 'center', padding: 10 },
  dimmed: { opacity: 0.55 },
  artEmoji: { fontSize: 34, marginBottom: 7 },
  artName: { color: '#725c49', fontSize: 10, fontWeight: '700', textAlign: 'center' },
  body: { flex: 1, justifyContent: 'center', paddingVertical: 14, paddingHorizontal: 14 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  name: { color: '#2f2924', fontSize: 15, fontWeight: '800', flex: 1 },
  price: { color: '#a3422e', fontSize: 14, fontWeight: '800' },
  description: { color: '#82766c', fontSize: 12, lineHeight: 17, marginTop: 6 },
  muted: { color: '#a39a90' },
  add: { color: '#a3422e', fontSize: 11, fontWeight: '800', marginTop: 10 },
  arrow: { fontSize: 14 },
  soldOut: { color: '#a64732', fontSize: 11, fontWeight: '800', marginTop: 10 },
});
