import { Link, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
  type SectionListData,
} from 'react-native';
import { AppText as Text } from '@/components/common/AppText';
import { HomeFoodCard, HomeFoodCardSkeleton } from '@/components/customer/HomeFoodCard';
import {
  getAllFoodOptions,
  getCategories,
  getMenuItems,
  getRestaurantInfo,
  type RestaurantInfo,
} from '@/services/customerService';
import { getSignedInCustomer, type CustomerProfile } from '@/services/customerAuthService';
import type { Category } from '@/types/category';
import type { Food } from '@/types/food';
import type { FoodOptionGroup } from '@/types/menu-options';
import { formatCurrency } from '@/utils/formatCurrency';
import { lowestMenuPrice } from '@/utils/priceCalculator';
import { KataleEatsTheme as theme } from '@/theme/katale-eats';
import { DEFAULT_RESTAURANT_INFO } from '@/constants/restaurant';
import { BrandWordmark } from '@/components/common/BrandWordmark';
import { useCart } from '@/store/cart-context';
import { getOpeningHoursEntries, getTodayOpeningHours } from '@/utils/openingHours';
import { useAuth } from '@/hooks/useAuth';

type MenuCategory = Category & { sortOrder?: number };
type HomeData = {
  restaurant: RestaurantInfo | null;
  categories: MenuCategory[];
  foods: Food[];
  optionGroups: FoodOptionGroup[];
};
type MenuRow = { key: string; items: Food[] };
type MenuSection = { key: string; title: string; categoryId: string; data: readonly MenuRow[] };
type MenuSectionData = SectionListData<MenuRow, MenuSection>;
type ViewableEntry = { isViewable: boolean; section?: MenuSection };
type ScrollableList = {
  scrollToLocation: (options: { sectionIndex: number; itemIndex: number; animated?: boolean; viewPosition?: number }) => void;
  scrollToOffset?: (options: { offset: number; animated?: boolean }) => void;
};

const EMPTY_HOME: HomeData = { restaurant: null, categories: [], foods: [], optionGroups: [] };
const SIDEBAR_WIDTH = 200;
const BODY_GAP = 24;
let cachedHomeData: HomeData | null = null;

export default function HomeScreen() {
  const { notice } = useLocalSearchParams<{ notice?: string }>();
  const { roleLookupError, retryRoleLookup } = useAuth();
  const { width } = useWindowDimensions();
  const { itemCount } = useCart();
  const wide = width >= 768;
  const columns = width >= 1200 ? 4 : width >= 768 ? 3 : 2;
  const listWidth = wide ? width - SIDEBAR_WIDTH - BODY_GAP : width;
  const cellWidth = (listWidth - theme.spacing.page * 2) / columns;

  const [data, setData] = useState<HomeData>(cachedHomeData ?? EMPTY_HOME);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState(!cachedHomeData);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [activeCategory, setActiveCategory] = useState('');
  const [searchText, setSearchText] = useState('');
  const [query, setQuery] = useState('');
  const [retryingRole, setRetryingRole] = useState(false);

  const noticeText = notice === 'dashboard-access-denied'
    ? "You don't have access to the dashboard."
    : notice === 'role-lookup-error' || roleLookupError
      ? "We couldn't verify your account role. You're limited to customer features."
      : notice === 'sign-out-offline'
        ? 'Signed out on this device; the server could not confirm sign out.'
      : '';

  async function retryRole() {
    setRetryingRole(true);
    try {
      await retryRoleLookup();
      router.replace('/');
    } finally {
      setRetryingRole(false);
    }
  }

  const listRef = useRef<SectionList<MenuRow, MenuSection> | null>(null);
  const sectionsRef = useRef<MenuSection[]>([]);
  const pendingSectionIndex = useRef<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(searchText.trim().toLowerCase()), 250);
    return () => clearTimeout(timer);
  }, [searchText]);

  const load = useCallback(async (pullToRefresh = false) => {
    if (pullToRefresh) setRefreshing(true);
    else if (!cachedHomeData) setLoading(true);
    setError('');
    try {
      const [restaurant, categories, foods, optionGroups] = await Promise.all([
        getRestaurantInfo(),
        getCategories(),
        getMenuItems(),
        getAllFoodOptions(),
      ]);
      const next: HomeData = {
        restaurant,
        categories: (categories as MenuCategory[]).slice().sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
        foods: foods.slice().sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
        optionGroups,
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
    getSignedInCustomer()
      .then((customer) => { if (mounted) setProfile(customer?.profile ?? null); })
      .catch(() => { if (mounted) setProfile(null); });
    return () => { mounted = false; clearTimeout(timer); };
  }, [load]);

  const groupsByItem = useMemo(() => {
    const map = new Map<string, FoodOptionGroup[]>();
    for (const group of data.optionGroups) {
      const list = map.get(group.food_item_id);
      if (list) list.push(group);
      else map.set(group.food_item_id, [group]);
    }
    return map;
  }, [data.optionGroups]);

  const priceLabelFor = useCallback((food: Food) => {
    const price = lowestMenuPrice(food, groupsByItem.get(food.id) ?? []);
    const amount = formatCurrency(price.amount);
    return price.from ? `From ${amount}` : amount;
  }, [groupsByItem]);

  const sections = useMemo<MenuSection[]>(() => {
    const visibleFoods = query
      ? data.foods.filter((food) => `${food.name} ${food.description ?? ''}`.toLowerCase().includes(query))
      : data.foods;
    const byCategory = new Map<string, Food[]>();
    for (const food of visibleFoods) {
      const list = byCategory.get(food.categoryId);
      if (list) list.push(food);
      else byCategory.set(food.categoryId, [food]);
    }
    const result: MenuSection[] = [];
    for (const category of data.categories) {
      const items = byCategory.get(category.id) ?? [];
      if (query && items.length === 0) continue;
      const rows: MenuRow[] = [];
      for (let index = 0; index < items.length; index += columns) {
        const chunk = items.slice(index, index + columns);
        rows.push({ key: `row-${chunk[0].id}`, items: chunk });
      }
      if (!rows.length) rows.push({ key: `empty-${category.id}`, items: [] });
      result.push({ key: category.id, title: category.name, categoryId: category.id, data: rows });
    }
    return result;
  }, [data.categories, data.foods, query, columns]);

  useEffect(() => {
    sectionsRef.current = sections;
  }, [sections]);

  const navCategories = useMemo(
    () => sections.map((section) => ({ id: section.categoryId, name: section.title })),
    [sections],
  );

  const scrollableList = useCallback(() => listRef.current as unknown as ScrollableList | null, []);

  const scrollToCategory = useCallback((categoryId: string) => {
    setActiveCategory(categoryId);
    const index = sectionsRef.current.findIndex((section) => section.categoryId === categoryId);
    if (index < 0) return;
    pendingSectionIndex.current = index;
    scrollableList()?.scrollToLocation({ sectionIndex: index, itemIndex: 0, animated: true, viewPosition: 0 });
  }, [scrollableList]);

  const handleScrollToIndexFailed = useCallback((info: { index: number; averageItemLength: number }) => {
    scrollableList()?.scrollToOffset?.({ offset: Math.max(0, info.averageItemLength * info.index - 160), animated: false });
    const target = pendingSectionIndex.current;
    if (target !== null) {
      setTimeout(() => {
        scrollableList()?.scrollToLocation({ sectionIndex: target, itemIndex: 0, animated: true, viewPosition: 0 });
      }, 120);
    }
  }, [scrollableList]);

  const viewabilityConfig = useMemo(
    () => ({
      viewAreaCoveragePercentThreshold: 25,
      itemVisiblePercentThreshold: 20,
      minimumViewTime: 80,
    }),
    [],
  );
  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewableEntry[] }) => {
      const token = viewableItems.find((entry) => entry.isViewable);
      const categoryId = token?.section?.categoryId;
      if (categoryId) setActiveCategory((current) => (current === categoryId ? current : categoryId));
    },
    [],
  );

  const renderRow = useCallback(({ item: row }: { item: MenuRow }) => {
    if (!row.items.length) {
      return (
        <View style={styles.categoryEmpty}>
          <Text style={styles.categoryEmptyText}>No items in this category right now.</Text>
        </View>
      );
    }
    return (
      <View style={styles.cardRow}>
        {row.items.map((food, index) => (
          <View
            key={food.id}
            style={[styles.cell, { width: cellWidth, paddingLeft: index === 0 ? 0 : 7, paddingRight: index === row.items.length - 1 ? 0 : 7 }]}
          >
            <HomeFoodCard food={food} priceLabel={priceLabelFor(food)} />
          </View>
        ))}
      </View>
    );
  }, [cellWidth, priceLabelFor]);

  const keyExtractor = useCallback((row: MenuRow) => row.key, []);

  const renderSectionHeader = useCallback(({ section }: { section: MenuSectionData }) => {
    const count = section.data.reduce((sum, row) => sum + row.items.length, 0);
    return (
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{section.title}</Text>
        {count > 0 ? <Text style={styles.sectionCount}>{count} {count === 1 ? 'item' : 'items'}</Text> : null}
      </View>
    );
  }, []);

  const todayHours = getTodayOpeningHours(data.restaurant?.opening_hours);
  const startLabel = !data.restaurant ? 'Loading menu…' : data.restaurant.is_open ? 'Start order' : 'Closed';
  const handleStartOrder = useCallback(() => {
    const first = sectionsRef.current[0]?.categoryId;
    if (first) scrollToCategory(first);
  }, [scrollToCategory]);

  const offline = /internet connection|network|failed to fetch|timed?\s*out/i.test(error);
  const showSkeleton = loading && data.foods.length === 0;

  const listHeader = (
    <>
      <OrderBanner restaurant={data.restaurant} todayHours={todayHours} startLabel={startLabel} onStart={handleStartOrder} />
      <View style={styles.pageIntro}>
        <Text style={styles.eyebrow}>{(data.restaurant?.name ?? 'THE MENU').toUpperCase()}</Text>
        <Text style={styles.pageTitle}>Good food, made fresh.</Text>
        <Text style={styles.pageSubtitle}>Choose a favourite and we’ll get it cooking.</Text>
      </View>
      <MenuSearch value={searchText} onChangeText={setSearchText} />
    </>
  );

  const listEmpty = showSkeleton ? (
    <View>
      {[0, 1, 2].map((rowKey) => (
        <View key={rowKey} style={styles.cardRow}>
          {Array.from({ length: columns }).map((_, cellKey) => (
            <View
              key={cellKey}
              style={[styles.cell, { width: cellWidth, paddingLeft: cellKey === 0 ? 0 : 7, paddingRight: cellKey === columns - 1 ? 0 : 7 }]}
            >
              <HomeFoodCardSkeleton />
            </View>
          ))}
        </View>
      ))}
    </View>
  ) : error && sections.length === 0 ? (
    <View style={styles.errorCard}>
      <Text style={styles.errorTitle}>{offline ? 'You appear to be offline' : 'We could not load the menu'}</Text>
      <Text style={styles.errorText}>{offline ? 'Check your internet connection, then try again.' : error}</Text>
      <Pressable onPress={() => void load()} style={styles.retryButton} accessibilityRole="button"><Text style={styles.retryText}>Retry</Text></Pressable>
    </View>
  ) : query ? (
    <View style={styles.emptyCard}>
      <Text style={styles.emptyTitle}>No items found</Text>
      <Text style={styles.emptyText}>Try another search to find something delicious.</Text>
    </View>
  ) : !loading && !error && data.categories.length === 0 ? (
    <View style={styles.emptyCard}>
      <Text style={styles.emptyTitle}>Menu coming soon</Text>
      <Text style={styles.emptyText}>There are no menu categories available right now.</Text>
    </View>
  ) : !loading && !error && data.foods.length === 0 ? (
    <View style={styles.emptyCard}>
      <Text style={styles.emptyTitle}>We’re preparing the menu</Text>
      <Text style={styles.emptyText}>Pull down to refresh and check again.</Text>
    </View>
  ) : null;

  const listFooter = (
    <>
      {error && sections.length > 0 ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Menu update failed</Text>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => void load(true)} style={styles.retryButton} accessibilityRole="button"><Text style={styles.retryText}>Retry</Text></Pressable>
        </View>
      ) : null}
      <RestaurantFooter restaurant={data.restaurant} />
    </>
  );

  return (
    <View style={styles.screen}>
      <TopBar profile={profile} itemCount={itemCount} />
      {noticeText ? <View style={styles.accessNotice}>
        <Text style={styles.accessNoticeText}>{noticeText}</Text>
        {notice === 'role-lookup-error' || roleLookupError
          ? <Pressable accessibilityRole="button" disabled={retryingRole} onPress={() => void retryRole()}><Text style={styles.accessNoticeAction}>{retryingRole ? 'Checking…' : 'Retry'}</Text></Pressable>
          : <Pressable accessibilityRole="button" onPress={() => router.replace('/')}><Text style={styles.accessNoticeAction}>Dismiss</Text></Pressable>}
      </View> : null}
      <View style={wide ? styles.bodyRow : styles.bodyColumn}>
        {wide ? <CategorySidebar categories={navCategories} active={activeCategory} onChoose={scrollToCategory} /> : null}
        <View style={styles.listArea}>
          {!wide ? <CategoryTabs categories={navCategories} active={activeCategory} onChoose={scrollToCategory} /> : null}
          <SectionList
            ref={listRef}
            sections={sections}
            keyExtractor={keyExtractor}
            renderItem={renderRow}
            renderSectionHeader={renderSectionHeader}
            ListHeaderComponent={listHeader}
            ListFooterComponent={listFooter}
            ListEmptyComponent={listEmpty ?? undefined}
            stickySectionHeadersEnabled={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={theme.color.primary} colors={[theme.color.primary]} progressBackgroundColor={theme.color.paper} />
            }
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            onScrollToIndexFailed={handleScrollToIndexFailed}
          />
        </View>
      </View>
    </View>
  );
}

function TopBar({ profile, itemCount }: { profile: CustomerProfile | null; itemCount: number }) {
  const name = DEFAULT_RESTAURANT_INFO.name;
  return (
    <View style={styles.topBar}>
      <Link href="/" asChild><Pressable style={styles.brand} accessibilityRole="link" accessibilityLabel={`${name} home`}>
        <BrandWordmark compact />
      </Pressable></Link>
      <View style={styles.topActions}>
        <Link href={profile ? '/account' : '/login'} asChild><Pressable style={styles.signInButton} accessibilityRole="link" accessibilityLabel={profile ? 'Open your profile' : 'Sign in'}>
          <Text style={styles.profileIcon}>{profile ? initials(profile) : '♙'}</Text><Text style={styles.signInText}>{profile ? firstName(profile) : 'Sign In'}</Text>
        </Pressable></Link>
        <Link href="/cart" asChild><Pressable style={styles.cartButton} accessibilityRole="link" accessibilityLabel={`Open cart, ${itemCount} items`}>
          <Text style={styles.cartIcon}>▱</Text><Text style={styles.cartLabel}>Cart</Text>{itemCount > 0 && <View style={styles.cartBadge}><Text style={styles.cartBadgeText}>{itemCount}</Text></View>}
        </Pressable></Link>
      </View>
    </View>
  );
}

function OrderBanner({ restaurant, todayHours, startLabel, onStart }: { restaurant: RestaurantInfo | null; todayHours: string; startLabel: string; onStart: () => void }) {
  const closed = !restaurant?.is_open;
  return (
    <View style={styles.orderBanner}>
      <View style={styles.bannerMessage}>
        <Text style={styles.bannerTitle}>HUNGRY? ORDER FOR DELIVERY</Text>
        <View style={styles.statusRow}>
          <View style={[styles.statusDot, closed && styles.statusClosed]} />
          <Text style={styles.bannerStatus}>{restaurant ? (restaurant.is_open ? 'Open now' : 'Closed') : 'Checking kitchen'}</Text>
          {!!todayHours && <Text style={styles.bannerHours}>Today {todayHours}</Text>}
        </View>
      </View>
      <View style={styles.bannerAction}>
        <Text style={styles.deliveryFee}>{restaurant ? `Delivery ${formatCurrency(restaurant.delivery_fee, restaurant.currency || 'ZAR')}` : 'Fresh food, made to order'}</Text>
        <Pressable disabled={closed} onPress={onStart} style={[styles.startButton, closed && styles.startButtonDisabled]} accessibilityRole="button" accessibilityLabel={startLabel}>
          <Text style={[styles.startButtonText, closed && styles.startButtonTextDisabled]}>{closed ? 'Closed' : startLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function CategoryTabs({ categories, active, onChoose }: { categories: { id: string; name: string }[]; active: string; onChoose: (id: string) => void }) {
  return (
    <View style={styles.stickyTabs}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsContent}>
        {categories.map((category) => (
          <Pressable
            key={category.id}
            onPress={() => onChoose(category.id)}
            style={({ pressed }) => [
              styles.categoryChip,
              active === category.id && styles.categoryChipActive,
              pressed && styles.categoryChipPressed,
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: active === category.id }}
            accessibilityLabel={`Jump to ${category.name}`}
            accessibilityHint="Scrolls the menu to this category."
          >
            <Text style={[styles.categoryChipText, active === category.id && styles.categoryChipTextActive]}>{category.name}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

function CategorySidebar({ categories, active, onChoose }: { categories: { id: string; name: string }[]; active: string; onChoose: (id: string) => void }) {
  return (
    <View style={styles.sidebar}>
      <View style={styles.sidebarHeader}>
        <Text style={styles.sidebarTitle}>MENU</Text>
        <Text style={styles.sidebarSubtitle}>{categories.length} categories</Text>
      </View>
      <ScrollView style={styles.sidebarScroll} contentContainerStyle={styles.sidebarList} showsVerticalScrollIndicator={false}>
        {categories.map((category) => {
          const selected = active === category.id;
          return (
            <Pressable
              key={category.id}
              onPress={() => onChoose(category.id)}
              style={({ pressed }) => [
                styles.sidebarItem,
                selected && styles.sidebarItemActive,
                pressed && styles.categoryChipPressed,
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`Jump to ${category.name}`}
              accessibilityHint="Scrolls the menu to this category."
            >
              <View style={[styles.sidebarIndicator, selected && styles.sidebarIndicatorActive]} />
              <Text numberOfLines={1} style={[styles.sidebarText, selected && styles.sidebarTextActive]}>{category.name}</Text>
              {selected ? <Text style={styles.sidebarArrow}>›</Text> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function RestaurantFooter({ restaurant }: { restaurant: RestaurantInfo | null }) {
  const hours = getOpeningHoursEntries(restaurant?.opening_hours ?? DEFAULT_RESTAURANT_INFO.opening_hours);
  const name = restaurant?.name?.trim() || DEFAULT_RESTAURANT_INFO.name;
  const description = restaurant?.description?.trim() || DEFAULT_RESTAURANT_INFO.description;
  const phone = restaurant?.phone?.trim();
  const email = restaurant?.email?.trim();
  const address = restaurant?.address?.trim();
  const deliveryFee = Number(restaurant?.delivery_fee ?? DEFAULT_RESTAURANT_INFO.delivery_fee);
  const hasDeliveryFee = Number.isFinite(deliveryFee);
  const currency = restaurant?.currency || DEFAULT_RESTAURANT_INFO.currency;
  const deliveryFeeLabel = currency === 'ZAR'
    ? `R${deliveryFee.toFixed(2)}`
    : `${currency} ${deliveryFee.toFixed(2)}`;
  return (
    <View style={styles.footer}>
      <View style={styles.footerInner}>
        <View style={styles.footerGrid}>
          <View style={styles.footerColumn}>
            <Text style={styles.footerBrand}>{name}</Text>
            {description ? <Text style={styles.footerCopy}>{description}</Text> : null}
          </View>
          {address || phone || email ? (
            <View style={styles.footerColumn}>
              <Text style={styles.footerHeading}>Contact</Text>
              {address ? <Text style={styles.footerCopy}>{address}</Text> : null}
              {phone ? <Text style={styles.footerCopy}>{phone}</Text> : null}
              {email ? <Text style={styles.footerCopy}>{email}</Text> : null}
            </View>
          ) : null}
          {hours.length > 0 ? (
            <View style={styles.footerColumn}>
              <Text style={styles.footerHeading}>Opening hours</Text>
              <View style={styles.footerHoursBlock}>
                {hours.map((entry) => (
                  <Text key={entry.key} style={styles.footerHours}>{`${entry.day} · ${entry.hours}`}</Text>
                ))}
              </View>
            </View>
          ) : null}
          {hasDeliveryFee ? (
            <View style={styles.footerColumn}>
              <Text style={styles.footerHeading}>Delivery</Text>
              <Text style={styles.footerCopy}>Delivery fee {deliveryFeeLabel}</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.footerLegal}>
          <Text style={styles.footerLegalText}>© {new Date().getFullYear()} {name}. All rights reserved.</Text>
        </View>
      </View>
    </View>
  );
}

function MenuSearch({ value, onChangeText }: { value: string; onChangeText: (value: string) => void }) {
  return (
    <View style={styles.searchWrap}>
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
        {!!value && (
          <Pressable onPress={() => onChangeText('')} style={styles.clearButton} accessibilityRole="button" accessibilityLabel="Clear search">
            <Text style={styles.clearText}>×</Text>
          </Pressable>
        )}
      </View>
      <View style={styles.searchRule} />
    </View>
  );
}

function firstName(profile: CustomerProfile) { return profile.name.trim().split(/\s+/)[0] || 'Profile'; }
function initials(profile: CustomerProfile) { return `${profile.name.trim().charAt(0)}${profile.surname.trim().charAt(0)}`.toUpperCase() || '•'; }
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.color.paper },
  accessNotice: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingVertical: 11, backgroundColor: '#FFF0EF' },
  accessNoticeText: { flex: 1, color: '#7E2D20', fontSize: 12, lineHeight: 17 },
  accessNoticeAction: { color: theme.color.primaryDark, fontSize: 12, fontWeight: '800', paddingVertical: 6 },
  bodyRow: { flex: 1, flexDirection: 'row', alignItems: 'stretch' },
  bodyColumn: { flex: 1 },
  listArea: { flex: 1, minWidth: 0 },
  listContent: { paddingBottom: 0 },
  topBar: { minHeight: 70, paddingHorizontal: theme.spacing.page, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.color.paper, borderBottomWidth: 1, borderBottomColor: theme.color.border },
  brand: { minHeight: 48, flexDirection: 'row', alignItems: 'center' },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 }, signInButton: { minHeight: 44, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12 }, profileIcon: { width: 27, height: 27, lineHeight: 27, overflow: 'hidden', textAlign: 'center', borderRadius: 14, color: theme.color.primaryDark, backgroundColor: '#F8EFEC', fontSize: 14, fontWeight: '700' }, signInText: { color: theme.color.ink, fontSize: 12, fontWeight: '600' }, cartButton: { minHeight: 44, minWidth: 72, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 12, backgroundColor: theme.color.subtle }, cartIcon: { color: theme.color.ink, fontSize: 20 }, cartLabel: { color: theme.color.ink, fontSize: 12, fontWeight: '700' }, cartBadge: { minWidth: 19, height: 19, borderRadius: 10, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.color.primary }, cartBadgeText: { color: theme.color.ink, fontSize: 10, fontWeight: '800' },
  orderBanner: { minHeight: 92, paddingHorizontal: theme.spacing.page, paddingVertical: 14, backgroundColor: theme.color.banner, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 }, bannerMessage: { flex: 1 }, bannerTitle: { color: theme.color.paper, fontSize: 13, fontWeight: '800', letterSpacing: 0.4 }, statusRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8, flexWrap: 'wrap' }, statusDot: { width: 8, height: 8, borderRadius: 5, backgroundColor: '#72C28A' }, statusClosed: { backgroundColor: '#E6826D' }, bannerStatus: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' }, bannerHours: { color: '#D7D0CA', fontSize: 10 }, bannerAction: { alignItems: 'flex-end', gap: 7 }, deliveryFee: { color: '#E0D9D3', fontSize: 10 }, startButton: { minWidth: 132, minHeight: 44, paddingHorizontal: 18, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.color.primary }, startButtonDisabled: { backgroundColor: '#66605B' }, startButtonText: { color: theme.color.ink, fontSize: 12, fontWeight: '800' }, startButtonTextDisabled: { color: theme.color.paper },
  pageIntro: { paddingHorizontal: theme.spacing.page, paddingTop: 24, paddingBottom: 17 }, eyebrow: { color: theme.color.primaryDark, fontSize: 9, letterSpacing: 1.5, fontWeight: '800' }, pageTitle: { color: theme.color.ink, fontSize: 28, lineHeight: 36, fontWeight: '900', marginTop: 4 }, pageSubtitle: { color: theme.color.muted, fontSize: 12, marginTop: 4 },
  stickyTabs: { backgroundColor: theme.color.paper, borderBottomWidth: 1, borderBottomColor: theme.color.border }, tabsContent: { paddingHorizontal: theme.spacing.page, paddingVertical: 10, gap: 8 }, categoryChip: { minHeight: 42, paddingHorizontal: 15, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius.pill, borderWidth: 1, borderColor: theme.color.border, backgroundColor: theme.color.paper }, categoryChipActive: { borderColor: theme.color.primary, backgroundColor: theme.color.primary }, categoryChipText: { color: theme.color.muted, fontSize: 11, fontWeight: '600' }, categoryChipTextActive: { color: theme.color.paper, fontWeight: '700' }, categoryChipPressed: { opacity: 0.72 },
  sidebar: { width: SIDEBAR_WIDTH, minHeight: 0, paddingTop: 16, paddingHorizontal: 14, paddingBottom: 12, borderRightWidth: 1, borderRightColor: theme.color.border, backgroundColor: '#FFFCFA' }, sidebarHeader: { paddingHorizontal: 3, paddingBottom: 14 }, sidebarTitle: { color: theme.color.ink, fontSize: 18, letterSpacing: 0.8, fontWeight: '900' }, sidebarSubtitle: { color: theme.color.muted, fontSize: 10, marginTop: 3 }, sidebarScroll: { flex: 1 }, sidebarList: { gap: 4, paddingBottom: 12 }, sidebarItem: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 9, borderRadius: 10 }, sidebarItemActive: { backgroundColor: '#FFF0E9' }, sidebarIndicator: { width: 4, height: 20, borderRadius: 2, backgroundColor: 'transparent' }, sidebarIndicatorActive: { backgroundColor: theme.color.primary }, sidebarText: { flex: 1, color: theme.color.muted, fontSize: 12, fontWeight: '500' }, sidebarTextActive: { color: theme.color.ink, fontWeight: '800' }, sidebarArrow: { color: theme.color.primary, fontSize: 20, lineHeight: 22, fontWeight: '700' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: theme.spacing.page, paddingTop: 22, paddingBottom: 11 }, sectionTitle: { color: theme.color.ink, fontSize: 21, lineHeight: 27, fontWeight: '900' }, sectionCount: { color: theme.color.muted, fontSize: 10 },
  cardRow: { flexDirection: 'row', paddingHorizontal: theme.spacing.page }, cell: { paddingBottom: 14 }, categoryEmpty: { marginHorizontal: theme.spacing.page, minHeight: 65, padding: 14, borderRadius: theme.radius.control, justifyContent: 'center', backgroundColor: theme.color.subtle }, categoryEmptyText: { color: theme.color.muted, fontSize: 11 },
  searchWrap: { paddingHorizontal: theme.spacing.page, marginTop: 4, marginBottom: 22 }, searchField: { minHeight: 48, borderRadius: theme.radius.pill, borderWidth: 1, borderColor: theme.color.border, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: theme.color.paper }, searchIcon: { width: 19, height: 19, justifyContent: 'center' }, searchIconLens: { width: 13, height: 13, borderRadius: 7, borderWidth: 2, borderColor: theme.color.muted }, searchIconHandle: { position: 'absolute', width: 7, height: 2, borderRadius: 1, right: 0, bottom: 1, backgroundColor: theme.color.muted, transform: [{ rotate: '45deg' }] }, searchInput: { flex: 1, minHeight: 44, paddingVertical: 0, color: theme.color.ink, fontSize: 13, fontWeight: '600' }, clearButton: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.color.subtle }, clearText: { color: theme.color.muted, fontSize: 18, lineHeight: 20 }, searchRule: { height: 1, backgroundColor: theme.color.ink, marginTop: 10 },
  errorCard: { marginHorizontal: theme.spacing.page, padding: 17, borderRadius: theme.radius.control, backgroundColor: theme.color.dangerSurface, marginBottom: 18 }, errorTitle: { color: theme.color.danger, fontSize: 14, fontWeight: '800' }, errorText: { color: theme.color.ink, fontSize: 11, lineHeight: 17, marginTop: 5 }, retryButton: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: 16, marginTop: 9, borderRadius: 10, backgroundColor: theme.color.primary }, retryText: { color: theme.color.paper, fontSize: 11, fontWeight: '800' }, emptyCard: { marginHorizontal: theme.spacing.page, minHeight: 110, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.color.subtle, borderRadius: theme.radius.card, marginBottom: 20, padding: 20 }, emptyTitle: { color: theme.color.ink, fontSize: 15, fontWeight: '800' }, emptyText: { color: theme.color.muted, fontSize: 11, marginTop: 5, textAlign: 'center' },
  footer: { marginTop: 20, paddingHorizontal: theme.spacing.page, paddingVertical: 25, backgroundColor: theme.color.banner }, footerInner: { width: '100%', maxWidth: 1380, alignSelf: 'center' }, footerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 24 }, footerColumn: { flexGrow: 1, flexBasis: 200 }, footerBrand: { color: theme.color.paper, fontSize: 17, fontWeight: '800' }, footerHeading: { color: theme.color.paper, fontSize: 11, fontWeight: '700' }, footerCopy: { color: '#E0D9D3', fontSize: 11, lineHeight: 17, marginTop: 6 }, footerHours: { color: '#E0D9D3', fontSize: 10, marginTop: 4 }, footerHoursBlock: { marginTop: 4, gap: 3 }, footerLegal: { marginTop: 24, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#4A4A4D' }, footerLegalText: { color: '#BEB8B2', fontSize: 10 },
});
