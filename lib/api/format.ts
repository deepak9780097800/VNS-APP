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
export function hasDiscount(n: Pick<VipNumber, 'compare_at_price' | 'unit_price'>): boolean {
  return parsePrice(n.compare_at_price) > parsePrice(n.unit_price);
}

/** Discount percentage off the base unit price (0 when no real discount). */
export function discountPercent(
  n: Pick<VipNumber, 'compare_at_price' | 'unit_price'>,
): number {
  const compare = parsePrice(n.compare_at_price);
  const unit = parsePrice(n.unit_price);
  if (compare <= unit) return 0;
  return Math.round(((compare - unit) / compare) * 100);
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
 * Recycled FlashList cells and detail screens read ready-to-render strings
 * and numeric prices in O(1) without repeating regex or Intl work.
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

  const model: NumberDisplayModel = {
    title: item.productname?.trim() || item.number,
    unitPrice,
    gstPrice,
    gstAmount,
    compareAtPrice,
    formattedGstPrice: formatINR(gstPrice),
    formattedUnitPrice: formatINR(unitPrice),
    formattedGstAmount: formatINR(gstAmount),
    formattedCompareAtPrice: formatINR(compareAtPrice),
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
