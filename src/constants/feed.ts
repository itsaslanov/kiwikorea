// Home feed + search: sorting and paging.
export const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
] as const;

export type SortValue = (typeof SORT_OPTIONS)[number]["value"];

/**
 * "Shop by budget" (home): one tap shows everything priced at or under the amount (?max=), most for the money first.
 * 0 = "Free". Amounts in KRW; a custom amount is typed in. It's the same filter as the desktop sidebar's Max price.
 */
export const BUDGET = {
  presets: [0, 10_000, 30_000, 50_000, 100_000],
  /** Phone "Other amount" sheet: tap to add to the amount instead of typing. */
  quickAdd: [10_000, 50_000, 100_000],
  /** Picking a budget sorts by price, high to low: what you can get for your money, best first. */
  sort: "price_desc",
} as const satisfies { presets: readonly number[]; quickAdd: readonly number[]; sort: SortValue };

export const FEED_PAGE_SIZE = 20;

export const SEARCH_LIMITS = {
  /** Longest search text kept from the URL. */
  queryMax: 100,
  /** Only the first few words are used (each word adds an ILIKE condition). */
  maxWords: 5,
} as const;
/** Pages loaded automatically while scrolling, before the "Load more items" button. */
export const FEED_AUTO_PAGES = 3;
/** Cards visible without scrolling (desktop first row / mobile first two rows) load their photo eagerly; the rest lazily. */
export const FEED_EAGER_CARDS = 4;
