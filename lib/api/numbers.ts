import { apiFetch, isAbortError } from './client';
import { USE_MOCKS } from './config';
import { parsePrice, sellerTier } from './format';
import type {
  Category,
  ListResponse,
  SearchNumbersParams,
  VipNumber,
} from './types';

/**
 * Search tiers, in display priority order. The site fans out to all of these
 * in parallel so premium/high-value numbers aren't missed; we merge + dedupe.
 */
const SEARCH_ENDPOINTS = [
  '/web/platinum/search',
  '/web/gold/search',
  '/web/silver/search',
  '/web/bronze/search',
  '/web/global/basic/search',
];

function createAbortError(reason?: unknown): Error {
  if (isAbortError(reason) && reason instanceof Error) return reason;
  const err = new Error('The operation was aborted.');
  err.name = 'AbortError';
  return err;
}

/** Attach pre-parsed numeric unit_price once at the API boundary without mutating. */
function attachParsedPrice(item: VipNumber): VipNumber {
  if (typeof item.unitPriceNum === 'number') return item;
  return { ...item, unitPriceNum: parsePrice(item.unit_price) };
}

/** Default per-tier page size across 5 parallel search tiers (5 * 12 = 60 items/page). */
const DEFAULT_TIER_PAGINATE = 12;

function buildSearchQuery(p: SearchNumbersParams): string {
  const qs = new URLSearchParams();
  qs.append('seller', p.seller ?? 'BASIC,PREMIUM');
  qs.append('star_status', 'true');
  qs.append('paginate', String(p.paginate ?? DEFAULT_TIER_PAGINATE));
  if (p.number) qs.append('number', p.number);
  if (p.start_with) qs.append('start_with', p.start_with);
  if (p.end_with) qs.append('end_with', p.end_with);
  if (p.any_where) qs.append('any_where', p.any_where);
  if (p.min_price != null) qs.append('min_price', String(p.min_price));
  if (p.max_price != null) qs.append('max_price', String(p.max_price));
  if (p.sort) qs.append('sort', p.sort);
  return qs.toString();
}

/** GET /web/categories — server-driven taxonomy (filter chips come from this). */
export async function getCategories(signal?: AbortSignal): Promise<Category[]> {
  if (USE_MOCKS) return MOCK_CATEGORIES;
  const resp = await apiFetch<{ data: Category[] }>('/web/categories', {
    skipAuth: true,
    signal,
  });
  return resp.data ?? [];
}

/**
 * GET /web/categories/search — one page of a category's numbers.
 *
 * The backend keys the listing off `category` = the PARENT category name and
 * `id` = a SUB-CATEGORY id (a top-level category id returns empty). Pagination
 * is page-based but embedded in `nextURL`, so we follow `nextURL` (cursor).
 * `seller` is an optional filter — only sent when the user picks one.
 */
export async function getCategoryPage(
  args: {
    category: string;
    id: number;
    paginate?: number;
    seller?: string;
    url?: string | null;
    signal?: AbortSignal;
  },
  signalArg?: AbortSignal,
): Promise<ListResponse<VipNumber>> {
  const signal = args.signal ?? signalArg;
  if (signal?.aborted) {
    throw createAbortError(signal.reason);
  }
  if (USE_MOCKS) return mockPage(args.url);
  let url = args.url;
  if (!url) {
    const qs = new URLSearchParams({
      category: args.category,
      id: String(args.id),
      paginate: String(args.paginate ?? 60),
    });
    if (args.seller) qs.append('seller', args.seller);
    url = `/web/categories/search?${qs}`;
  }
  const resp = await apiFetch<ListResponse<VipNumber>>(url, { skipAuth: true, signal });
  return {
    ...resp,
    data: (resp.data ?? []).map(attachParsedPrice),
  };
}

/** One cursor page across all search tiers, merged + deduped by productid. */
export interface SearchPage {
  data: VipNumber[];
  /** Per-tier nextURL (null when that tier is exhausted). */
  nextURLs: (string | null)[];
}

export async function searchNumbersPage(
  params: SearchNumbersParams,
  cursors?: (string | null)[],
  signal?: AbortSignal,
): Promise<SearchPage> {
  if (signal?.aborted) {
    throw createAbortError(signal.reason);
  }
  if (USE_MOCKS) {
    return {
      data: filterMock(params).map(attachParsedPrice),
      nextURLs: SEARCH_ENDPOINTS.map(() => null),
    };
  }

  const qs = buildSearchQuery(params);
  const urls = cursors ?? SEARCH_ENDPOINTS.map((ep) => `${ep}?${qs}`);

  let activeCount = 0;
  for (const u of urls) {
    if (u) activeCount += 1;
  }

  const settled = await Promise.allSettled(
    urls.map((u) =>
      u
        ? apiFetch<ListResponse<VipNumber>>(u, { skipAuth: true, signal })
        : Promise.resolve(null),
    ),
  );

  if (signal?.aborted) {
    throw createAbortError(signal.reason);
  }

  const seen = new Set<string>();
  const data: VipNumber[] = [];
  const nextURLs: (string | null)[] = [];
  let fulfilledActive = 0;
  let firstRejection: unknown = null;

  for (let i = 0; i < settled.length; i += 1) {
    const result = settled[i];
    if (!urls[i]) {
      nextURLs.push(null);
      continue;
    }

    if (result.status === 'rejected') {
      if (isAbortError(result.reason)) {
        throw result.reason;
      }
      if (firstRejection === null) {
        firstRejection = result.reason;
      }
      nextURLs.push(null);
      continue;
    }

    fulfilledActive += 1;
    const r = result.value;
    nextURLs.push(r?.nextURL ?? null);
    for (const raw of r?.data ?? []) {
      const key = String(raw.productid ?? raw.number);
      if (seen.has(key)) continue;
      seen.add(key);
      data.push(attachParsedPrice(raw));
    }
  }

  if (activeCount > 0 && fulfilledActive === 0 && firstRejection !== null) {
    throw firstRejection;
  }

  return { data, nextURLs };
}

/**
 * Bounded single-tier featured numbers loader for HomeScreen.
 * Queries the top tier (`platinum`) with `paginate=limit` first and only falls
 * back to lower tiers sequentially if fewer than `limit` unique items return.
 */
export async function getFeaturedNumbers(
  limit = 3,
  signal?: AbortSignal,
): Promise<VipNumber[]> {
  if (signal?.aborted) {
    throw createAbortError(signal.reason);
  }
  if (limit <= 0) return [];
  if (USE_MOCKS) {
    return MOCK_NUMBERS.slice(0, limit).map(attachParsedPrice);
  }

  const qs = buildSearchQuery({ paginate: limit });
  const seen = new Set<string>();
  const data: VipNumber[] = [];
  let anySucceeded = false;
  let firstError: unknown = null;

  for (const ep of SEARCH_ENDPOINTS) {
    if (signal?.aborted) {
      throw createAbortError(signal.reason);
    }

    try {
      const resp = await apiFetch<ListResponse<VipNumber>>(`${ep}?${qs}`, {
        skipAuth: true,
        signal,
      });
      anySucceeded = true;
      for (const raw of resp?.data ?? []) {
        const key = String(raw.productid ?? raw.number);
        if (seen.has(key)) continue;
        seen.add(key);
        data.push(attachParsedPrice(raw));
        if (data.length >= limit) {
          return data.slice(0, limit);
        }
      }
    } catch (err) {
      if (signal?.aborted || isAbortError(err)) {
        throw err;
      }
      if (firstError === null) {
        firstError = err;
      }
    }
  }

  if (!anySucceeded && firstError !== null) {
    throw firstError;
  }

  return data.slice(0, limit);
}

/** Convenience: merged first page of a tiered search. */
export async function searchNumbers(
  params: SearchNumbersParams = {},
  signal?: AbortSignal,
): Promise<VipNumber[]> {
  const page = await searchNumbersPage(params, undefined, signal);
  return page.data;
}

/** GET /web/product?productid=<id> (or ?number=<digits> for 10-digit input). */
export async function getNumber(
  idOrNumber: string | number,
  signal?: AbortSignal,
): Promise<VipNumber> {
  if (signal?.aborted) {
    throw createAbortError(signal.reason);
  }
  const val = String(idOrNumber);
  if (USE_MOCKS) {
    const compact = val.replace(/\s/g, '');
    const found = MOCK_NUMBERS.find(
      (n) => String(n.productid) === val || n.number.replace(/\s/g, '') === compact,
    );
    if (!found) throw new Error(`Number ${val} not found`);
    return attachParsedPrice(found);
  }
  const digits = val.replace(/\D/g, '');
  const param =
    digits.length === 10
      ? `number=${encodeURIComponent(digits)}`
      : `productid=${encodeURIComponent(val)}`;
  const resp = await apiFetch<{ data: VipNumber }>(`/web/product?${param}`, {
    skipAuth: true,
    signal,
  });
  return attachParsedPrice(resp.data);
}

// ---------------------------------------------------------------------------
// Mocks (USE_MOCKS) — shaped like the real backend so the UI renders offline.
// ---------------------------------------------------------------------------

function mockNumber(over: Partial<VipNumber> & Pick<VipNumber, 'productid' | 'number'>): VipNumber {
  const base: VipNumber = {
    productname: over.number,
    seller_type: 'basic',
    seller_status: 'active',
    product_status: 'active',
    star_status: 'Normal',
    unit_price: '3820.00',
    price_with_gst: '4797.00',
    gst_price: '977.00',
    compare_at_price: '3820.00',
    discount_expiry: null,
    total: 0,
    sum: 0,
    rtp: 'no',
    comingsoon: 'YES',
    comingsoon_date: null,
    rtp_date: null,
    category: '',
    sub_category: '',
    speciality: '',
    created_at: '2026-01-01 00:00:00',
    updated_at: '2026-01-01 00:00:00',
    ...over,
  };
  return { ...base, unitPriceNum: parsePrice(base.unit_price) };
}

const MOCK_NUMBERS: VipNumber[] = [
  mockNumber({
    productid: 1, number: '9876543210', unit_price: '24999.00', price_with_gst: '29498.82',
    gst_price: '4499.82', compare_at_price: '39999.00', seller_type: 'premium', star_status: 'Sponsored',
    total: 45, sum: 9, category: 'Sequential Numbers', sub_category: 'Descending |##| 10-9-8-7',
  }),
  mockNumber({
    productid: 2, number: '9999978600', unit_price: '15999.00', price_with_gst: '18878.82',
    gst_price: '2879.82', compare_at_price: '15999.00', seller_type: 'premium',
    total: 66, sum: 3, category: 'Repeating Numbers', sub_category: '786 |##| Triple 9',
  }),
  mockNumber({
    productid: 3, number: '9000090000', unit_price: '49999.00', price_with_gst: '58998.82',
    gst_price: '8999.82', compare_at_price: '74999.00', seller_type: 'premium',
    total: 18, sum: 9, category: 'Mirror Numbers', sub_category: 'Doublling (AABBCC) |##| **XYXY**',
  }),
  mockNumber({
    productid: 4, number: '8888812345', unit_price: '32999.00', price_with_gst: '38938.82',
    gst_price: '5939.82', compare_at_price: '32999.00', seller_type: 'premium',
    total: 56, sum: 2, category: 'Penta Number', sub_category: 'AAAAA |##| Sequential',
  }),
  mockNumber({
    productid: 5, number: '7000700700', unit_price: '3820.00', price_with_gst: '4797.00',
    gst_price: '977.00', compare_at_price: '3820.00', seller_type: 'basic',
    total: 28, sum: 1, category: 'xyxy (2 times)', sub_category: 'ABAB-XYXY',
  }),
];

const MOCK_CATEGORIES: Category[] = [
  {
    id: 19,
    name: 'Penta Numbers',
    sub_categories: [
      { id: 155, name: 'Penta AAAAA' },
      { id: 156, name: 'Penta Ending' },
    ],
  },
  {
    id: 20,
    name: '786 Numbers',
    sub_categories: [
      { id: 201, name: '786 Ending' },
      { id: 202, name: '786 Repeating' },
    ],
  },
  {
    id: 21,
    name: 'Mirror Numbers',
    sub_categories: [{ id: 301, name: 'Mirror ABAB' }],
  },
  {
    id: 22,
    name: 'Sequential Numbers',
    sub_categories: [{ id: 401, name: 'Ascending' }, { id: 402, name: 'Descending' }],
  },
];

function filterMock(params: SearchNumbersParams): VipNumber[] {
  return MOCK_NUMBERS.filter((n) => {
    const compact = n.number.replace(/\s/g, '');
    if (params.number && !compact.includes(params.number.replace(/\s/g, ''))) return false;
    if (params.start_with && !compact.startsWith(params.start_with)) return false;
    if (params.end_with && !compact.endsWith(params.end_with)) return false;
    if (params.any_where && !compact.includes(params.any_where)) return false;
    if (params.seller) {
      const tiers = params.seller.toLowerCase().split(',');
      if (!tiers.includes(sellerTier(n))) return false;
    }
    const price = n.unitPriceNum ?? parsePrice(n.unit_price);
    if (params.min_price != null && price < params.min_price) return false;
    if (params.max_price != null && price > params.max_price) return false;
    return true;
  });
}

/** Single-page mock (cursor style): first page returns all, no nextURL. */
function mockPage(url?: string | null): ListResponse<VipNumber> {
  return {
    status: 'success',
    message: null,
    data: url ? [] : MOCK_NUMBERS.map(attachParsedPrice),
    nextURL: null,
    previousURL: null,
    total: MOCK_NUMBERS.length,
  };
}
