import { FlashList } from '@shopify/flash-list';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { NumberCard } from '@/components/NumberCard';
import { FilterChip, Screen, StatusBanner, TextField, ThemedText } from '@/components/ui';
import { dedupePagesIncremental } from '@/lib/api/dedupePages';
import { getNumberDisplay } from '@/lib/api/format';
import { getCategories, getCategoryPage, searchNumbersPage } from '@/lib/api/numbers';
import type { Category, SearchNumbersParams, SubCategory } from '@/lib/api/types';
import { useDebouncedValue } from '@/lib/hooks/useDebouncedValue';
import { seedNumberDetailCache } from '@/lib/query';
import { useTheme } from '@/theme';

type SellerFilter = 'ALL' | 'PREMIUM' | 'BASIC';
type SortMode = 'none' | 'price_asc' | 'price_desc';

const SELLERS: { key: SellerFilter; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'PREMIUM', label: 'Premium' },
  { key: 'BASIC', label: 'Basic' },
];

const SORTS: { key: SortMode; label: string; accessibleLabel: string }[] = [
  { key: 'none', label: 'Relevance', accessibleLabel: 'Sort by relevance' },
  { key: 'price_asc', label: 'Price ↑', accessibleLabel: 'Price low to high' },
  { key: 'price_desc', label: 'Price ↓', accessibleLabel: 'Price high to low' },
];

export default function SearchScreen() {
  const theme = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [query, setQuery] = useState('');
  const [activeParent, setActiveParent] = useState<Category | null>(null);
  const [activeSub, setActiveSub] = useState<SubCategory | null>(null);
  const [seller, setSeller] = useState<SellerFilter>('ALL');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState<SortMode>('none');

  const debouncedQuery = useDebouncedValue(query, 300);
  const debouncedMinPrice = useDebouncedValue(minPrice, 300);
  const debouncedMaxPrice = useDebouncedValue(maxPrice, 300);

  const searchMode = debouncedQuery.trim().length > 0;

  const catsQuery = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => getCategories(signal),
    staleTime: 30 * 60 * 1000,
  });

  // On load, pick the first parent category so browse mode has content.
  useEffect(() => {
    if (!searchMode && !activeParent && catsQuery.data?.length) {
      setActiveParent(catsQuery.data[0]);
    }
  }, [searchMode, activeParent, catsQuery.data]);

  // When the parent changes, auto-select its first sub-category.
  useEffect(() => {
    if (activeParent) {
      setActiveSub(activeParent.sub_categories?.[0] ?? null);
    }
  }, [activeParent]);

  const selectParent = (cat: Category) => setActiveParent(cat);

  const searchParams = useMemo<SearchNumbersParams>(
    () => ({
      number: debouncedQuery.trim() || undefined,
      seller: seller === 'ALL' ? 'BASIC,PREMIUM' : seller,
      min_price: debouncedMinPrice ? Number(debouncedMinPrice) : undefined,
      max_price: debouncedMaxPrice ? Number(debouncedMaxPrice) : undefined,
    }),
    [debouncedQuery, seller, debouncedMinPrice, debouncedMaxPrice],
  );

  // Search: cursor pagination across tiers (per-tier nextURLs).
  const searchList = useInfiniteQuery({
    queryKey: ['search', searchParams],
    queryFn: ({ pageParam, signal }) => searchNumbersPage(searchParams, pageParam, signal),
    initialPageParam: undefined as (string | null)[] | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.nextURLs.some(Boolean) ? lastPage.nextURLs : undefined,
    enabled: searchMode,
  });

  // Category browse: parent name + sub-category id, cursor pagination via nextURL.
  const categoryList = useInfiniteQuery({
    queryKey: ['category', activeSub?.id, seller],
    queryFn: ({ pageParam, signal }) =>
      getCategoryPage({
        category: activeParent!.name,
        id: activeSub!.id,
        seller: seller === 'ALL' ? undefined : seller,
        url: pageParam,
        signal,
      }),
    initialPageParam: undefined as string | null | undefined,
    getNextPageParam: (lastPage) => lastPage.nextURL ?? undefined,
    enabled: !searchMode && !!activeParent && !!activeSub,
  });

  const rawItems = useMemo(() => {
    const pages = searchMode ? searchList.data?.pages : categoryList.data?.pages;
    return dedupePagesIncremental(pages);
  }, [searchMode, searchList.data?.pages, categoryList.data?.pages]);

  const items = useMemo(() => {
    let list = rawItems;
    if (seller !== 'ALL') {
      const tier = seller.toLowerCase();
      list = list.filter((n) => getNumberDisplay(n).tier === tier);
    }

    const min = debouncedMinPrice ? Number(debouncedMinPrice) : undefined;
    const max = debouncedMaxPrice ? Number(debouncedMaxPrice) : undefined;
    if (min != null || max != null) {
      list = list.filter((n) => {
        const p = n.unitPriceNum ?? getNumberDisplay(n).unitPrice;
        if (min != null && p < min) return false;
        if (max != null && p > max) return false;
        return true;
      });
    }

    if (sort === 'price_asc') {
      list = [...list].sort(
        (a, b) =>
          (a.unitPriceNum ?? getNumberDisplay(a).unitPrice) -
          (b.unitPriceNum ?? getNumberDisplay(b).unitPrice),
      );
    } else if (sort === 'price_desc') {
      list = [...list].sort(
        (a, b) =>
          (b.unitPriceNum ?? getNumberDisplay(b).unitPrice) -
          (a.unitPriceNum ?? getNumberDisplay(a).unitPrice),
      );
    }
    return list;
  }, [rawItems, seller, debouncedMinPrice, debouncedMaxPrice, sort]);

  const isLoading = searchMode ? searchList.isLoading : categoryList.isLoading;
  const isError = searchMode ? searchList.isError : categoryList.isError;
  const isFetchingNextPage = searchMode
    ? searchList.isFetchingNextPage
    : categoryList.isFetchingNextPage;
  const activeUpdatedAt = searchMode ? searchList.dataUpdatedAt : categoryList.dataUpdatedAt;

  function handleRetry() {
    if (searchMode) {
      void searchList.refetch();
    } else {
      void categoryList.refetch();
    }
  }

  function loadMore() {
    if (searchMode) {
      if (searchList.hasNextPage && !searchList.isFetchingNextPage) {
        void searchList.fetchNextPage();
      }
    } else if (categoryList.hasNextPage && !categoryList.isFetchingNextPage) {
      void categoryList.fetchNextPage();
    }
  }

  return (
    <Screen title="Search | VNS" scroll={false} padded={false}>
      <View style={styles.header}>
        <TextField
          label="Search VIP numbers"
          value={query}
          onChangeText={setQuery}
          placeholder="e.g. 786, 99999…"
          keyboardType="number-pad"
          inputStyle={styles.searchInput}
        />

        {!searchMode ? (
          <>
            {/* Parent categories */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
              role="group"
              aria-label="Categories"
              accessibilityLabel="Categories"
            >
              {catsQuery.data?.map((cat) => (
                <FilterChip
                  key={String(cat.id)}
                  label={cat.name}
                  selected={activeParent?.id === cat.id}
                  tone="primary"
                  size="md"
                  onPress={() => selectParent(cat)}
                />
              ))}
            </ScrollView>

            {/* Sub-categories of the active parent */}
            {activeParent?.sub_categories?.length ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
                role="group"
                aria-label="Sub-categories"
                accessibilityLabel="Sub-categories"
              >
                {activeParent.sub_categories.map((sub) => (
                  <FilterChip
                    key={String(sub.id)}
                    label={sub.name}
                    selected={activeSub?.id === sub.id}
                    tone="accent"
                    size="sm"
                    onPress={() => setActiveSub(sub)}
                  />
                ))}
              </ScrollView>
            ) : null}
          </>
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
          role="group"
          aria-label="Seller tier and sort options"
          accessibilityLabel="Seller tier and sort options"
        >
          <View
            style={styles.inlineGroup}
            role="group"
            aria-label="Seller tier"
            accessibilityLabel="Seller tier"
          >
            {SELLERS.map((s) => (
              <FilterChip
                key={s.key}
                label={s.label}
                selected={seller === s.key}
                tone="accent"
                size="sm"
                onPress={() => setSeller(s.key)}
              />
            ))}
          </View>
          <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
          <View
            style={styles.inlineGroup}
            role="group"
            aria-label="Sort order"
            accessibilityLabel="Sort order"
          >
            {SORTS.map((s) => (
              <FilterChip
                key={s.key}
                label={s.label}
                accessibilityLabel={s.accessibleLabel}
                selected={sort === s.key}
                tone="primary"
                size="sm"
                onPress={() => setSort(s.key)}
              />
            ))}
          </View>
        </ScrollView>

        <View
          style={styles.priceRow}
          role="group"
          aria-label="Price range"
          accessibilityLabel="Price range"
        >
          <TextField
            label="Min price (₹)"
            value={minPrice}
            onChangeText={setMinPrice}
            placeholder="Min ₹"
            keyboardType="number-pad"
            containerStyle={styles.priceField}
            inputStyle={styles.priceInput}
          />
          <TextField
            label="Max price (₹)"
            value={maxPrice}
            onChangeText={setMaxPrice}
            placeholder="Max ₹"
            keyboardType="number-pad"
            containerStyle={styles.priceField}
            inputStyle={styles.priceInput}
          />
        </View>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <StatusBanner mode="status" loading message="Loading numbers…" />
        </View>
      ) : isError ? (
        <View style={styles.center}>
          <StatusBanner
            mode="alert"
            message="Could not load numbers. Please try again."
            onRetry={handleRetry}
          />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.center}>
          <StatusBanner mode="status">
            <ThemedText tone="secondary" style={styles.emptyText}>
              <ThemedText tone="secondary" lang="hi">
                कोई नंबर नहीं मिला
              </ThemedText>
              {' (no numbers found).'}
            </ThemedText>
          </StatusBanner>
        </View>
      ) : (
        <FlashList
          data={items}
          keyExtractor={(item) => String(item.productid)}
          renderItem={({ item }) => (
            <NumberCard
              item={item}
              onPress={(n) => {
                seedNumberDetailCache(queryClient, n, activeUpdatedAt);
                router.push(`/number/${n.productid}`);
              }}
            />
          )}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          onEndReachedThreshold={0.5}
          onEndReached={loadMore}
          ListFooterComponent={
            isFetchingNextPage ? (
              <StatusBanner
                mode="status"
                compact
                loading
                message="Loading more numbers…"
                style={styles.footer}
              />
            ) : null
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 8,
  },
  searchInput: {
    paddingVertical: 10,
    fontSize: 16,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
    alignItems: 'center',
  },
  inlineGroup: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  divider: { width: 1, alignSelf: 'stretch', marginHorizontal: 4 },
  priceRow: {
    flexDirection: 'row',
    gap: 10,
  },
  priceField: {
    flex: 1,
  },
  priceInput: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
  },
  list: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyText: { textAlign: 'center' },
  footer: { paddingVertical: 16, alignItems: 'center' },
});
