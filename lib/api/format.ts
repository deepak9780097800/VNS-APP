import type { SellerTier, VipNumber } from './types';

let inrFormatter: Intl.NumberFormat | null = null;
try {
  inrFormatter = new Intl.NumberFormat('en-IN');
} catch {
  inrFormatter = null;
}

/** Parse a decimal price string. "3820.00" -> 3820, "3,820.50" -> 3820.5. */
export function parsePrice(value: string | number | null | undefined): number {
  if (value == null) return 0;
  const n = parseFloat(String(value).replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
}

/** Render a number as INR, e.g. 3820 -> "₹3,820". */
export function formatINR(value: number): string {
  const rounded = Math.round(value);
  if (inrFormatter) {
    return `₹${inrFormatter.format(rounded)}`;
  }
  return `₹${rounded.toLocaleString('en-IN')}`;
}

/** Normalize the lowercase-ish seller_type to a known tier. */
export function sellerTier(n: Pick<VipNumber, 'seller_type'>): SellerTier {
  return (n.seller_type ?? '').toLowerCase() === 'premium' ? 'premium' : 'basic';
}

/** A real discount exists only when compare_at_price > unit_price. */
export function hasDiscount(
  n: Pick<VipNumber, 'compare_at_price' | 'unit_price' | 'unitPriceNum'>,
): boolean {
  if (!n.compare_at_price) return false;
  const unit = typeof n.unitPriceNum === 'number' ? n.unitPriceNum : parsePrice(n.unit_price);
  return parsePrice(n.compare_at_price) > unit;
}

/** Discount percentage off the base unit price (0 when no real discount). */
export function discountPercent(
  n: Pick<VipNumber, 'compare_at_price' | 'unit_price' | 'unitPriceNum'>,
): number {
  const compare = parsePrice(n.compare_at_price);
  const unit = typeof n.unitPriceNum === 'number' ? n.unitPriceNum : parsePrice(n.unit_price);
  if (compare <= unit) return 0;
  return Math.round(((compare - unit) / compare) * 100);
}

/**
 * Lightweight zero-allocation check matching `patternTags(n).length > 0`.
 * Used by FlashList getItemType so off-screen items skip regex/Set/array allocation.
 */
function hasCleanTagToken(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const len = raw.length;
  let i = 0;
  while (i < len) {
    // Skip |##| delimiter sequences
    if (
      raw.charCodeAt(i) === 124 && // '|'
      i + 3 < len &&
      raw.charCodeAt(i + 1) === 35 && // '#'
      raw.charCodeAt(i + 2) === 35 && // '#'
      raw.charCodeAt(i + 3) === 124 // '|'
    ) {
      i += 4;
      continue;
    }
    const ch = raw.charCodeAt(i);
    // Non-whitespace and not '*' (42)
    if (ch !== 42 && ch > 32 && ch !== 160) {
      return true;
    }
    i += 1;
  }
  return false;
}

export function hasPatternTags(
  n: Pick<VipNumber, 'category' | 'sub_category' | 'speciality'>,
): boolean {
  const cat = n.category?.trim();
  const sub = n.sub_category?.trim();
  if (cat || sub) {
    return hasCleanTagToken(cat) || hasCleanTagToken(sub);
  }
  return hasCleanTagToken(n.speciality);
}

/**
 * Human pattern labels for a number. The backend keeps pattern info in
 * `category` / `sub_category` (|##|-separated, sometimes with ** markers),
 * falling back to `speciality`. Returns unique, cleaned labels.
 */
export function patternTags(
  n: Pick<VipNumber, 'category' | 'sub_category' | 'speciality'>,
): string[] {
  const raw = [n.category, n.sub_category].filter(Boolean).join(' |##| ');
  const source = raw.trim() || n.speciality || '';
  const labels = source
    .split('|##|')
    .map((s) => s.replace(/\*+/g, '').trim())
    .filter((s) => s.length > 0);
  return Array.from(new Set(labels)).slice(0, 4);
}

/** Precomputed display view model cached once per VipNumber object reference. */
export interface NumberDisplayModel {
  title: string;
  unitPrice: number;
  gstPrice: number;
  gstAmount: number;
  compareAtPrice: number;
  formattedGstPrice: string;
  formattedUnitPrice: string;
  formattedGstAmount: string;
  formattedCompareAtPrice: string;
  showDiscount: boolean;
  discountPercent: number;
  tier: SellerTier;
  isPremium: boolean;
  isSponsored: boolean;
  tags: string[];
}

const displayCache = new WeakMap<VipNumber, NumberDisplayModel>();

/**
 * Compute and WeakMap-cache all derived display fields for a catalog number.
 * Secondary currency strings (`formattedUnitPrice`, `formattedGstAmount`,
 * `formattedCompareAtPrice`) are computed lazily on first read and memoized
 * on the cached model so visible cards skip unused Intl.NumberFormat work.
 */
export function getNumberDisplay(item: VipNumber): NumberDisplayModel {
  const cached = displayCache.get(item);
  if (cached) return cached;

  const unitPrice =
    typeof item.unitPriceNum === 'number' ? item.unitPriceNum : parsePrice(item.unit_price);
  const rawGstPrice = parsePrice(item.price_with_gst);
  const gstPrice = rawGstPrice || unitPrice;
  const gstAmount = parsePrice(item.gst_price);
  const compareAtPrice = parsePrice(item.compare_at_price);
  const showDiscount = compareAtPrice > unitPrice;
  const discountPct = showDiscount
    ? Math.round(((compareAtPrice - unitPrice) / compareAtPrice) * 100)
    : 0;
  const tier = sellerTier(item);

  let lazyUnitPrice: string | undefined;
  let lazyGstAmount: string | undefined;
  let lazyCompareAtPrice: string | undefined;

  const model: NumberDisplayModel = {
    title: item.productname?.trim() || item.number,
    unitPrice,
    gstPrice,
    gstAmount,
    compareAtPrice,
    formattedGstPrice: formatINR(gstPrice),
    get formattedUnitPrice() {
      if (lazyUnitPrice === undefined) lazyUnitPrice = formatINR(unitPrice);
      return lazyUnitPrice;
    },
    get formattedGstAmount() {
      if (lazyGstAmount === undefined) lazyGstAmount = formatINR(gstAmount);
      return lazyGstAmount;
    },
    get formattedCompareAtPrice() {
      if (lazyCompareAtPrice === undefined) lazyCompareAtPrice = formatINR(compareAtPrice);
      return lazyCompareAtPrice;
    },
    showDiscount,
    discountPercent: discountPct,
    tier,
    isPremium: tier === 'premium',
    isSponsored: (item.star_status ?? '').toLowerCase() === 'sponsored',
    tags: patternTags(item),
  };

  displayCache.set(item, model);
  return model;
}
