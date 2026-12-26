import type { VipNumber } from './types';

export interface NumberPageLike {
  data?: VipNumber[];
}

interface PageAccumulator {
  pageRefs: NumberPageLike[];
  seen: Set<string>;
  items: VipNumber[];
}

const EMPTY_ITEMS: VipNumber[] = [];
const pageCache = new WeakMap<NumberPageLike, PageAccumulator>();

/**
 * Incrementally deduplicate paginated VipNumber pages by `productid ?? number`.
 *
 * Keyed via WeakMap on the first page object reference so appending page P only
 * scans items in page P (O(|P|)) instead of rescanning all earlier pages, and
 * automatically resets & garbage-collects whenever the query or first page
 * changes.
 */
export function dedupePagesIncremental(
  pages: readonly NumberPageLike[] | undefined,
): VipNumber[] {
  if (!pages || pages.length === 0) return EMPTY_ITEMS;

  const firstPage = pages[0];
  let acc = pageCache.get(firstPage);

  if (acc) {
    const prevCount = acc.pageRefs.length;
    const prefixMatches =
      prevCount <= pages.length &&
      acc.pageRefs.every((ref, idx) => ref === pages[idx]);

    if (prefixMatches) {
      if (pages.length === prevCount) {
        return acc.items;
      }

      const added: VipNumber[] = [];
      for (let i = prevCount; i < pages.length; i += 1) {
        const page = pages[i];
        acc.pageRefs.push(page);
        for (const item of page.data ?? []) {
          const key = String(item.productid ?? item.number);
          if (acc.seen.has(key)) continue;
          acc.seen.add(key);
          added.push(item);
        }
      }

      if (added.length > 0) {
        acc.items = [...acc.items, ...added];
      }
      return acc.items;
    }
  }

  const seen = new Set<string>();
  const items: VipNumber[] = [];
  const pageRefs: NumberPageLike[] = [];

  for (let i = 0; i < pages.length; i += 1) {
    const page = pages[i];
    pageRefs.push(page);
    for (const item of page.data ?? []) {
      const key = String(item.productid ?? item.number);
      if (seen.has(key)) continue;
      seen.add(key);
      items.push(item);
    }
  }

  acc = { pageRefs, seen, items };
  pageCache.set(firstPage, acc);
  return items;
}
