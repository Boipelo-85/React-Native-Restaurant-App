import { Link } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, useWindowDimensions, View, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';
import { HomeFoodCard, HomeFoodCardSkeleton } from '@/components/customer/HomeFoodCard';
import { getCategories, getMenuItems, getRestaurantInfo, type RestaurantInfo } from '@/services/customerService';
import { getSignedInCustomer, type CustomerProfile } from '@/services/customerAuthService';
import type { Category } from '@/types/category';
import type { Food } from '@/types/food';
import { formatCurrency } from '@/utils/formatCurrency';
import { KataleEatsTheme as theme } from '@/theme/katale-eats';
import { useCart } from '@/store/cart-context';

type HomeData = { restaurant: RestaurantInfo | null; categories: Category[]; foods: Food[] };
let cachedHomeData: HomeData | null = null;

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const { itemCount } = useCart();
  const wide = width >= 768;
  const columns = width >= 1200 ? 4 : width >= 768 ? 3 : 2;
  const [data, setData] = useState<HomeData>(cachedHomeData ?? { restaurant: null, categories: [], foods: [] });
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState(!cachedHomeData);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [activeCategory, setActiveCategory] = useState('');
  const scrollRef = useRef<ScrollViewInstance>(null);
  const menuTopRef = useRef(0);
  const menuListTop = useRef(0);
  const sectionPositions = useRef<Record<string, number>>({});

  const load = useCallback(async (pullToRefresh = false) => {
    if (pullToRefresh) setRefreshing(true);
    else if (!cachedHomeData) setLoading(true);
    setError('');
    try {
      const [restaurant, categories, foods] = await Promise.all([getRestaurantInfo(), getCategories(), getMenuItems()]);
      const next = {
        restaurant,
        categories: categories.slice().sort((a, b) => ((a as Category & { sortOrder?: number }).sortOrder ?? 0) - ((b as Category & { sortOrder?: number }).sortOrder ?? 0)),
        foods: foods.slice().sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
      };
      cachedHomeData = next;
      setData(next);
      setActiveCategory((current) => current || next.categories[0]?.id || '');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The menu could not be loaded. Check your connection and try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => { void load(); }, 0);
    let mounted = true;
    getSignedInCustomer().then((customer) => { if (mounted) setProfile(customer?.profile ?? null); }).catch(() => { if (mounted) setProfile(null); });
    return () => { mounted = false; clearTimeout(timer); };
  }, [load]);

  function scrollToCategory(id: string) {
    setActiveCategory(id);
    const position = sectionPositions.current[id];
    if (position !== undefined) scrollRef.current?.scrollTo({ y: Math.max(0, position - 118), animated: true });
  }

  function recordMenuList(event: LayoutChangeEvent) { menuListTop.current = event.nativeEvent.layout.y; }
  function recordSection(id: string, event: LayoutChangeEvent) {
    sectionPositions.current[id] = menuTopRef.current + menuListTop.current + event.nativeEvent.layout.y;
  }

  function updateActiveCategory(y: number) {
    let next = data.categories[0]?.id ?? '';
    for (const category of data.categories) {
      const position = sectionPositions.current[category.id];
      if (position !== undefined && position <= y + 150) next = category.id;
    }
    if (next) setActiveCategory((current) => current === next ? current : next);
  }

  const restaurant = data.restaurant;
  const todayHours = getTodayHours(restaurant?.opening_hours);
  const startLabel = !restaurant ? 'Loading menu…' : restaurant.is_open ? 'Start order' : 'Closed';

  return (
    <View style={styles.screen}>
      <TopBar profile={profile} itemCount={itemCount} />
      <HomeContent
        data={data}
        profile={profile}
        wide={wide}
        columns={columns}
        loading={loading}
        refreshing={refreshing}
        error={error}
        activeCategory={activeCategory}
        startLabel={startLabel}
        todayHours={todayHours}
        scrollRef={scrollRef}
        menuTopRef={menuTopRef}
        recordMenuList={recordMenuList}
        recordSection={recordSection}
        onRefresh={() => void load(true)}
        onRetry={() => void load()}
        onScroll={updateActiveCategory}
        onChooseCategory={scrollToCategory}
        foods={data.foods}
      />
    </View>
  );
}

function TopBar({ profile, itemCount }: { profile: CustomerProfile | null; itemCount: number }) {
  return (
    <View style={styles.topBar}>
      <Link href="/" asChild><Pressable style={styles.brand} accessibilityRole="link" accessibilityLabel="KataleEats home">
        <View style={styles.brandMark}><Text style={styles.brandMarkText}>K</Text></View>
        <Text style={styles.brandName}>KataleEats</Text>
      </Pressable></Link>
      <View style={styles.topActions}>
        <Link href={profile ? '/account' : '/sign-in'} asChild><Pressable style={styles.signInButton} accessibilityRole="link" accessibilityLabel={profile ? 'Open your profile' : 'Sign in'}>
          <Text style={styles.profileIcon}>{profile ? initials(profile) : '♙'}</Text><Text style={styles.signInText}>{profile ? firstName(profile) : 'Sign In'}</Text>
        </Pressable></Link>
        <Link href="/cart" asChild><Pressable style={styles.cartButton} accessibilityRole="link" accessibilityLabel={`Open cart, ${itemCount} items`}>
          <Text style={styles.cartIcon}>▱</Text><Text style={styles.cartLabel}>Cart</Text>{itemCount > 0 && <View style={styles.cartBadge}><Text style={styles.cartBadgeText}>{itemCount}</Text></View>}
        </Pressable></Link>
      </View>
    </View>
  );
}

function HomeContent(props: {
  data: HomeData; profile: CustomerProfile | null; wide: boolean; columns: number; loading: boolean; refreshing: boolean; error: string;
  activeCategory: string; startLabel: string; todayHours: string; scrollRef: React.RefObject<ScrollViewInstance | null>;
  menuTopRef: React.MutableRefObject<number>; recordMenuList: (event: LayoutChangeEvent) => void;
  recordSection: (id: string, event: LayoutChangeEvent) => void; onRefresh: () => void; onRetry: () => void;
  onScroll: (y: number) => void; onChooseCategory: (id: string) => void; foods: Food[];
}) {
  const { data, wide, columns, loading, refreshing, error, activeCategory, startLabel, todayHours, scrollRef, menuTopRef, recordMenuList, recordSection, onRefresh, onRetry, onScroll, onChooseCategory, foods } = props;
  const categories = data.categories;
  const [searchQuery, setSearchQuery] = useState('');
  const filteredFoods = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return query
      ? foods.filter((food) => `${food.name} ${food.description ?? ''}`.toLowerCase().includes(query))
      : foods;
  }, [foods, searchQuery]);
  const foodsByCategory = useMemo(() => {
    const groups = new Map<string, Food[]>();
    filteredFoods.forEach((food) => {
      const items = groups.get(food.categoryId) ?? [];
      items.push(food);
      groups.set(food.categoryId, items);
    });
    return groups;
  }, [filteredFoods]);
  const visibleCategories = searchQuery.trim()
    ? categories.filter((category) => (foodsByCategory.get(category.id)?.length ?? 0) > 0)
    : categories;
  const noSearchResults = searchQuery.trim().length > 0 && !loading && categories.length > 0 && filteredFoods.length === 0;
  const menu = <View onLayout={recordMenuList} style={styles.menuList}>
    {visibleCategories.map((category) => {
      const items = foodsByCategory.get(category.id) ?? [];
      return <View key={category.id} onLayout={(event) => recordSection(category.id, event)} style={styles.menuSection}>
        <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>{category.name}</Text><Text style={styles.sectionCount}>{items.length} {items.length === 1 ? 'item' : 'items'}</Text></View>
        {items.length ? <View style={styles.foodGrid}>{items.map((food) => <View key={food.id} style={[styles.foodCell, { width: `${100 / columns}%` }]}><HomeFoodCard food={food} /></View>)}</View>
          : <View style={styles.categoryEmpty}><Text style={styles.categoryEmptyText}>No items in this category right now.</Text></View>}
      </View>;
    })}
  </View>;

  return <ScrollView
    ref={scrollRef}
    style={styles.scroll}
    contentContainerStyle={styles.scrollContent}
    showsVerticalScrollIndicator={false}
    stickyHeaderIndices={wide ? undefined : [2]}
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.color.primary} colors={[theme.color.primary]} />}
    onScroll={(event) => onScroll(event.nativeEvent.contentOffset.y)}
    scrollEventThrottle={120}
  >
    <OrderBanner restaurant={data.restaurant} todayHours={todayHours} startLabel={startLabel} onStart={() => onChooseCategory(categories[0]?.id ?? '')} />
    <View style={styles.pageIntro}><Text style={styles.eyebrow}>THE KATALE EATS MENU</Text><Text style={styles.pageTitle}>Good food, made fresh.</Text><Text style={styles.pageSubtitle}>Choose a favourite and we’ll get it cooking.</Text></View>
    {!wide && <CategoryTabs categories={categories} active={activeCategory} onChoose={onChooseCategory} />}
    <View style={styles.menuArea} onLayout={(event) => { menuTopRef.current = event.nativeEvent.layout.y; }}>
      <MenuSearch value={searchQuery} onChangeText={setSearchQuery} />
      {noSearchResults
        ? <View style={styles.emptyCard}><Text style={styles.emptyTitle}>No items found</Text><Text style={styles.emptyText}>Try another search to find something delicious.</Text></View>
        : wide
          ? <View style={styles.desktopLayout}><CategorySidebar categories={visibleCategories} active={activeCategory} onChoose={onChooseCategory} />{menu}</View>
          : menu}
      {loading && <View style={styles.skeletonGrid}>{[0, 1, 2, 3].map((key) => <View key={key} style={[styles.foodCell, { width: `${100 / columns}%` }]}><HomeFoodCardSkeleton /></View>)}</View>}
      {error ? <View style={styles.errorCard}><Text style={styles.errorTitle}>{data.categories.length ? 'Menu update failed' : 'We could not load the menu'}</Text><Text style={styles.errorText}>{error}</Text><Pressable onPress={onRetry} style={styles.retryButton} accessibilityRole="button"><Text style={styles.retryText}>Retry</Text></Pressable></View> : null}
      {!loading && !error && categories.length === 0 && <View style={styles.emptyCard}><Text style={styles.emptyTitle}>Menu coming soon</Text><Text style={styles.emptyText}>There are no menu categories available right now.</Text></View>}
      {!loading && !searchQuery.trim() && categories.length > 0 && data.foods.length === 0 && !error ? <View style={styles.emptyCard}><Text style={styles.emptyTitle}>We’re preparing the menu</Text><Text style={styles.emptyText}>Pull down to refresh and check again.</Text></View> : null}
    </View>
    <RestaurantFooter restaurant={data.restaurant} todayHours={todayHours} />
  </ScrollView>;
}

function OrderBanner({ restaurant, todayHours, startLabel, onStart }: { restaurant: RestaurantInfo | null; todayHours: string; startLabel: string; onStart: () => void }) {
  const closed = !restaurant?.is_open;
  return <View style={styles.orderBanner}>
    <View style={styles.bannerMessage}><Text style={styles.bannerTitle}>HUNGRY? LET’S GET YOU FED.</Text><View style={styles.statusRow}><View style={[styles.statusDot, closed && styles.statusClosed]} /><Text style={styles.bannerStatus}>{restaurant ? (restaurant.is_open ? 'Open now' : 'Closed') : 'Checking kitchen'}</Text>{!!todayHours && <Text style={styles.bannerHours}>Today {todayHours}</Text>}</View></View>
    <View style={styles.bannerAction}><Text style={styles.deliveryFee}>{restaurant ? `Delivery ${formatCurrency(restaurant.delivery_fee, restaurant.currency || 'ZAR')}` : 'Fresh food, made to order'}</Text><Pressable disabled={closed} onPress={onStart} style={[styles.startButton, closed && styles.startButtonDisabled]} accessibilityRole="button" accessibilityLabel={startLabel}><Text style={[styles.startButtonText, closed && styles.startButtonTextDisabled]}>{startLabel}</Text></Pressable></View>
  </View>;
}

function CategoryTabs({ categories, active, onChoose }: { categories: Category[]; active: string; onChoose: (id: string) => void }) {
  return <View style={styles.stickyTabs}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsContent}>
    {categories.map((category) => <Pressable key={category.id} onPress={() => onChoose(category.id)} style={[styles.categoryChip, active === category.id && styles.categoryChipActive]} accessibilityRole="button" accessibilityState={{ selected: active === category.id }}><Text style={[styles.categoryChipText, active === category.id && styles.categoryChipTextActive]}>{category.name}</Text></Pressable>)}
  </ScrollView></View>;
}

function CategorySidebar({ categories, active, onChoose }: { categories: Category[]; active: string; onChoose: (id: string) => void }) {
  return <View style={styles.sidebar}><Text style={styles.sidebarTitle}>MENU</Text>{categories.map((category) => <Pressable key={category.id} onPress={() => onChoose(category.id)} style={styles.sidebarItem} accessibilityRole="button" accessibilityState={{ selected: active === category.id }}><Text style={[styles.sidebarText, active === category.id && styles.sidebarTextActive]}>{category.name}</Text></Pressable>)}</View>;
}

function RestaurantFooter({ restaurant, todayHours }: { restaurant: RestaurantInfo | null; todayHours: string }) {
  return <View style={styles.footer}><View style={styles.footerInner}><Text style={styles.footerBrand}>KataleEats</Text><Text style={styles.footerCopy}>{restaurant?.address || 'Made fresh, served with care.'}</Text>{restaurant?.phone ? <Text style={styles.footerCopy}>{restaurant.phone}</Text> : null}<Text style={styles.footerHours}>{todayHours ? `Today’s hours · ${todayHours}` : 'Opening hours available in store'}</Text></View></View>;
}

function MenuSearch({ value, onChangeText }: { value: string; onChangeText: (value: string) => void }) {
  return <View style={styles.searchWrap}>
    <View style={styles.searchField}>
      <View style={styles.searchIcon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.searchIconLens} />
        <View style={styles.searchIconHandle} />
      </View>
      <TextInput
        accessibilityLabel="Search our menu"
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={onChangeText}
        placeholder="Search our menu"
        placeholderTextColor={theme.color.muted}
        returnKeyType="search"
        selectionColor={theme.color.primary}
        style={styles.searchInput}
        value={value}
      />
    </View>
    <View style={styles.searchRule} />
  </View>;
}

function firstName(profile: CustomerProfile) { return profile.name.trim().split(/\s+/)[0] || 'Profile'; }
function initials(profile: CustomerProfile) { return `${profile.name.trim().charAt(0)}${profile.surname.trim().charAt(0)}`.toUpperCase() || '•'; }
function getTodayHours(hours?: Record<string, string>) {
  if (!hours) return '';
  const weekday = new Intl.DateTimeFormat('en-ZA', { weekday: 'long' }).format(new Date()).toLowerCase();
  return hours[weekday] ?? hours[weekday[0].toUpperCase() + weekday.slice(1)] ?? '';
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.color.paper }, scroll: { flex: 1 }, scrollContent: { paddingBottom: 0 },
  topBar: { minHeight: 70, paddingHorizontal: theme.spacing.page, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.color.paper, borderBottomWidth: 1, borderBottomColor: theme.color.border },
  brand: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 9 }, brandMark: { width: 38, height: 38, borderRadius: 12, backgroundColor: theme.color.primary, alignItems: 'center', justifyContent: 'center' }, brandMarkText: { color: theme.color.ink, fontSize: 23, fontWeight: '900' }, brandName: { color: theme.color.ink, fontSize: 19, letterSpacing: -0.5, fontWeight: '800' },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 }, signInButton: { minHeight: 44, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12 }, profileIcon: { width: 27, height: 27, lineHeight: 27, overflow: 'hidden', textAlign: 'center', borderRadius: 14, color: theme.color.primaryDark, backgroundColor: '#F8EFEC', fontSize: 14, fontWeight: '700' }, signInText: { color: theme.color.ink, fontSize: 12, fontWeight: '600' }, cartButton: { minHeight: 44, minWidth: 72, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 12, backgroundColor: theme.color.subtle }, cartIcon: { color: theme.color.ink, fontSize: 20 }, cartLabel: { color: theme.color.ink, fontSize: 12, fontWeight: '700' }, cartBadge: { minWidth: 19, height: 19, borderRadius: 10, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.color.primary }, cartBadgeText: { color: theme.color.ink, fontSize: 10, fontWeight: '800' },
  orderBanner: { minHeight: 92, paddingHorizontal: theme.spacing.page, paddingVertical: 14, backgroundColor: theme.color.banner, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 }, bannerMessage: { flex: 1 }, bannerTitle: { color: theme.color.paper, fontSize: 13, fontWeight: '800', letterSpacing: 0.4 }, statusRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8, flexWrap: 'wrap' }, statusDot: { width: 8, height: 8, borderRadius: 5, backgroundColor: '#72C28A' }, statusClosed: { backgroundColor: '#E6826D' }, bannerStatus: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' }, bannerHours: { color: '#D7D0CA', fontSize: 10 }, bannerAction: { alignItems: 'flex-end', gap: 7 }, deliveryFee: { color: '#E0D9D3', fontSize: 10 }, startButton: { minWidth: 132, minHeight: 44, paddingHorizontal: 18, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.color.primary }, startButtonDisabled: { backgroundColor: '#66605B' }, startButtonText: { color: theme.color.ink, fontSize: 12, fontWeight: '800' }, startButtonTextDisabled: { color: theme.color.paper },
  pageIntro: { paddingHorizontal: theme.spacing.page, paddingTop: 24, paddingBottom: 17, width: '100%', maxWidth: 1380, alignSelf: 'center' }, eyebrow: { color: theme.color.primaryDark, fontSize: 9, letterSpacing: 1.5, fontWeight: '800' }, pageTitle: { color: theme.color.ink, fontSize: 28, lineHeight: 36, fontWeight: '900', marginTop: 4 }, pageSubtitle: { color: theme.color.muted, fontSize: 12, marginTop: 4 },
  stickyTabs: { zIndex: 5, backgroundColor: theme.color.paper, borderBottomWidth: 1, borderBottomColor: theme.color.border }, tabsContent: { paddingHorizontal: theme.spacing.page, paddingVertical: 10, gap: 8 }, categoryChip: { minHeight: 42, paddingHorizontal: 15, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius.pill, backgroundColor: theme.color.subtle }, categoryChipActive: { backgroundColor: theme.color.banner }, categoryChipText: { color: theme.color.ink, fontSize: 11, fontWeight: '600' }, categoryChipTextActive: { color: theme.color.paper, fontWeight: '700' },
  menuArea: { width: '100%', maxWidth: 1380, alignSelf: 'center', paddingHorizontal: theme.spacing.page, paddingTop: 10 }, searchWrap: { marginBottom: 22 }, searchField: { minHeight: 48, borderRadius: theme.radius.pill, borderWidth: 1, borderColor: theme.color.border, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: theme.color.paper }, searchIcon: { width: 19, height: 19, justifyContent: 'center' }, searchIconLens: { width: 13, height: 13, borderRadius: 7, borderWidth: 2, borderColor: theme.color.muted }, searchIconHandle: { position: 'absolute', width: 7, height: 2, borderRadius: 1, right: 0, bottom: 1, backgroundColor: theme.color.muted, transform: [{ rotate: '45deg' }] }, searchInput: { flex: 1, minHeight: 44, paddingVertical: 0, color: theme.color.ink, fontSize: 13, fontWeight: '600' }, searchRule: { height: 1, backgroundColor: theme.color.ink, marginTop: 10 },
  desktopLayout: { flexDirection: 'row', alignItems: 'flex-start', gap: 34 }, sidebar: { width: 210, paddingTop: 5, paddingRight: 10 }, sidebarTitle: { color: theme.color.ink, fontSize: 23, fontWeight: '900', marginBottom: 22 }, sidebarItem: { minHeight: 44, justifyContent: 'center' }, sidebarText: { color: theme.color.muted, fontSize: 13 }, sidebarTextActive: { color: theme.color.ink, fontWeight: '800' }, menuList: { flex: 1, minWidth: 0 }, menuSection: { marginBottom: 27 }, sectionHeader: { minHeight: 45, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 11 }, sectionTitle: { color: theme.color.ink, fontSize: 21, lineHeight: 27, fontWeight: '900' }, sectionCount: { color: theme.color.muted, fontSize: 10 }, foodGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: theme.spacing.cardGap }, foodCell: { paddingRight: theme.spacing.cardGap }, categoryEmpty: { minHeight: 65, padding: 14, borderRadius: theme.radius.control, justifyContent: 'center', backgroundColor: theme.color.subtle }, categoryEmptyText: { color: theme.color.muted, fontSize: 11 }, skeletonGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.cardGap, marginBottom: 20 },
  errorCard: { padding: 17, borderRadius: theme.radius.control, backgroundColor: theme.color.dangerSurface, marginBottom: 18 }, errorTitle: { color: theme.color.danger, fontSize: 14, fontWeight: '800' }, errorText: { color: theme.color.ink, fontSize: 11, lineHeight: 17, marginTop: 5 }, retryButton: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: 16, marginTop: 9, borderRadius: 10, backgroundColor: theme.color.primary }, retryText: { color: theme.color.paper, fontSize: 11, fontWeight: '800' }, emptyCard: { minHeight: 110, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.color.subtle, borderRadius: theme.radius.card, marginBottom: 20, padding: 20 }, emptyTitle: { color: theme.color.ink, fontSize: 15, fontWeight: '800' }, emptyText: { color: theme.color.muted, fontSize: 11, marginTop: 5, textAlign: 'center' },
  footer: { marginTop: 20, paddingHorizontal: theme.spacing.page, paddingVertical: 25, backgroundColor: theme.color.banner }, footerInner: { width: '100%', maxWidth: 1380, alignSelf: 'center' }, footerBrand: { color: theme.color.paper, fontSize: 17, fontWeight: '800' }, footerCopy: { color: '#E0D9D3', fontSize: 11, marginTop: 6 }, footerHours: { color: '#E0D9D3', fontSize: 10, marginTop: 12 },
});
