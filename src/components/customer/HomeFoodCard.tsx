import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { memo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';
import type { Food } from '@/types/food';
import { formatCurrency } from '@/utils/formatCurrency';
import { KataleEatsTheme as theme } from '@/theme/katale-eats';

export const HomeFoodCard = memo(function HomeFoodCard({ food, loading = false }: { food: Food; loading?: boolean }) {
  const body = (
    <View style={styles.card}>
      <View style={styles.imageFrame}>
        {food.imageUrl ? (
          <Image source={{ uri: food.imageUrl }} style={styles.image} contentFit="cover" transition={180} placeholderContentFit="cover" />
        ) : (
          <View style={styles.placeholder}><Text style={styles.placeholderMark}>KE</Text><Text style={styles.placeholderText}>Fresh from our kitchen</Text></View>
        )}
        {loading ? <View style={styles.loading}><ActivityIndicator color={theme.color.primary} /></View> : null}
      </View>
      <View style={styles.details}>
        <Text style={styles.name} numberOfLines={2}>{food.name}</Text>
        <Text style={styles.description} numberOfLines={1}>{food.description || 'Made fresh to order'}</Text>
        <View style={styles.bottomRow}><Text style={styles.price}>{formatCurrency(food.price)}</Text><View style={styles.viewButton}><Text style={styles.viewText}>View</Text></View></View>
      </View>
    </View>
  );

  return (
    <Link href={{ pathname: '/food/[id]', params: { id: food.id } }} asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={`View ${food.name}, ${formatCurrency(food.price)}`} style={({ pressed }) => [pressed && styles.pressed]}>
        {body}
      </Pressable>
    </Link>
  );
});

export function HomeFoodCardSkeleton() {
  return <View accessibilityLabel="Loading menu item" style={styles.card}><View style={[styles.imageFrame, styles.skeleton]} /><View style={styles.details}><View style={[styles.skeletonLine, { width: '72%' }]} /><View style={[styles.skeletonLine, { width: '92%', marginTop: 9 }]} /><View style={[styles.skeletonLine, { width: '48%', marginTop: 15 }]} /></View></View>;
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', minHeight: 254, borderRadius: theme.radius.card, backgroundColor: theme.color.paper, borderWidth: 1, borderColor: theme.color.border, shadowColor: theme.color.shadow, shadowOpacity: 1, shadowOffset: { width: 0, height: 2 }, shadowRadius: 8, elevation: 2 },
  imageFrame: { width: '100%', aspectRatio: 4 / 3, backgroundColor: '#EFE7DF', overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EFE7DF' },
  placeholderMark: { color: theme.color.primary, fontSize: 32, fontWeight: '900', letterSpacing: -2 },
  placeholderText: { color: theme.color.muted, fontSize: 10, marginTop: 4 },
  loading: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF99' },
  details: { padding: 11, minHeight: 112, justifyContent: 'space-between' },
  name: { color: theme.color.ink, fontSize: 14, lineHeight: 19, fontWeight: '700' },
  description: { color: theme.color.muted, fontSize: 10, lineHeight: 15, marginTop: 3 },
  bottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 9 },
  price: { color: theme.color.ink, fontSize: 13, fontWeight: '700' },
  viewButton: { minWidth: 52, minHeight: 36, paddingHorizontal: 12, borderRadius: 10, backgroundColor: theme.color.primary, alignItems: 'center', justifyContent: 'center' },
  viewText: { color: theme.color.ink, fontSize: 11, fontWeight: '700' },
  pressed: { opacity: 0.82 },
  skeleton: { opacity: 0.7 },
  skeletonLine: { height: 12, borderRadius: 6, backgroundColor: '#E8E1DA' },
});
