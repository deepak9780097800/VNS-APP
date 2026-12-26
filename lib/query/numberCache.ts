import type { InfiniteData, QueryClient } from '@tanstack/react-query';

import type { SearchPage } from '../api/numbers';
import type { ListResponse, VipNumber } from '../api/types';

export interface CachedNumberMatch {
  data: VipNumber;
  updatedAt: number;
}

/** Normalized detail query key (third segment is always stringified). */
export function detailQueryKey(id: string | number): readonly ['numbers', 'detail', string] {
  return ['numbers', 'detail', String(id)] as const;
}

/**
 * Seed the detail cache for `item` while preserving the originating list query's
 * `dataUpdatedAt` timestamp so stale list entries still revalidate in background.
 */
export function seedNumberDetailCache(
  client: QueryClient,
  item: VipNumber,
  updatedAt?: number,
): void {
  client.setQueryData<VipNumber>(
    detailQueryKey(item.productid),
    item,
    updatedAt && updatedAt > 0 ? { updatedAt } : undefined,
  );
}

function matchesIdOrNumber(item: VipNumber, idStr: string, tenDigit: string | null): boolean {
  if (String(item.productid) === idStr) return true;
  if (tenDigit && item.number.replace(/\D/g, '') === tenDigit) return true;
  return false;
}

/**
 * Look up a cached `VipNumber` and its `dataUpdatedAt` timestamp across the
 * featured, search, and category list query families for `initialData` fallback.
 */
export function findCachedNumber(
  client: QueryClient,
  idOrNumber: string | number,
): CachedNumberMatch | undefined {
  const idStr = String(idOrNumber);
  if (!idStr) return undefined;
  const digits = idStr.replace(/\D/g, '');
  const tenDigit = digits.length === 10 ? digits : null;

  let best: CachedNumberMatch | undefined;
  const consider = (item: VipNumber, updatedAt: number) => {
    if (!best || updatedAt > best.updatedAt) {
      best = { data: item, updatedAt };
    }
  };

  // 1. Featured list: ['numbers', 'featured'] -> VipNumber[]
  const featuredQueries = client.getQueryCache().findAll({
    queryKey: ['numbers', 'featured'],
  });
  for (const q of featuredQueries) {
    const list = q.state.data as VipNumber[] | undefined;
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (matchesIdOrNumber(item, idStr, tenDigit)) {
        consider(item, q.state.dataUpdatedAt);
        break;
      }
    }
  }

  // 2. Search infinite queries: ['search', ...] -> InfiniteData<SearchPage>
  const searchQueries = client.getQueryCache().findAll({
    queryKey: ['search'],
  });
  for (const q of searchQueries) {
    const inf = q.state.data as InfiniteData<SearchPage> | undefined;
    if (!inf?.pages) continue;
    for (const page of inf.pages) {
      const found = page?.data?.find((item) => matchesIdOrNumber(item, idStr, tenDigit));
      if (found) {
        consider(found, q.state.dataUpdatedAt);
        break;
      }
    }
  }

  // 3. Category infinite queries: ['category', ...] -> InfiniteData<ListResponse<VipNumber>>
  const categoryQueries = client.getQueryCache().findAll({
    queryKey: ['category'],
  });
  for (const q of categoryQueries) {
    const inf = q.state.data as InfiniteData<ListResponse<VipNumber>> | undefined;
    if (!inf?.pages) continue;
    for (const page of inf.pages) {
      const found = page?.data?.find((item) => matchesIdOrNumber(item, idStr, tenDigit));
      if (found) {
        consider(found, q.state.dataUpdatedAt);
        break;
      }
    }
  }

  return best;
}
