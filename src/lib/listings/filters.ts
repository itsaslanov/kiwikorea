// Feed filters <-> URL, and the card shape. No database code here, so client
// components (FilterSidebar, SortMenu, FeedList) can import it safely.
import { getCity, isValidArea } from "@/constants/areas";
import { isCategorySlug, type CategorySlug } from "@/constants/categories";
import { CONDITIONS, type ConditionLevel } from "@/constants/condition";
import { SEARCH_LIMITS, SORT_OPTIONS, type SortValue } from "@/constants/feed";

export type FeedFilters = {
  /** Search words (search page). Every word must appear in the title or description. */
  q?: string;
  category?: CategorySlug;
  conditions: ConditionLevel[];
  minPrice?: number;
  maxPrice?: number;
  sort: SortValue;
  /** Only this seller's listings (seller profile, /users/[id]). */
  seller?: string;
  /** Area (Figma M37): city slug, optionally one of its districts. Unset = "All of Korea". */
  city?: string;
  district?: string;
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function toPrice(value: string | undefined) {
  const n = Number(value);
  return value && Number.isInteger(n) && n >= 0 ? n : undefined;
}

/** Reads filters from the URL, ignoring anything invalid. */
export function parseFeedFilters(params: SearchParams): FeedFilters {
  const category = first(params.category);
  const sort = first(params.sort);
  const conditions = [params.condition ?? []].flat().filter((c): c is ConditionLevel => Object.hasOwn(CONDITIONS, c));
  const q = first(params.q)?.trim().replace(/\s+/g, " ").slice(0, SEARCH_LIMITS.queryMax) || undefined;
  const city = getCity(first(params.city))?.slug;
  const district = first(params.district);
  const seller = first(params.seller);

  return {
    q,
    seller: seller && /^[A-Za-z0-9_-]{10,64}$/.test(seller) ? seller : undefined,
    city,
    district: city && district && isValidArea(city, district) ? district : undefined,
    category: isCategorySlug(category) ? category : undefined,
    conditions,
    minPrice: toPrice(first(params.min)),
    maxPrice: toPrice(first(params.max)),
    sort: SORT_OPTIONS.some((o) => o.value === sort) ? (sort as SortValue) : "newest",
  };
}

/** Filters → query string, the reverse of parseFeedFilters. */
export function feedQuery(filters: FeedFilters) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.seller) params.set("seller", filters.seller);
  if (filters.city) params.set("city", filters.city);
  if (filters.city && filters.district) params.set("district", filters.district);
  if (filters.category) params.set("category", filters.category);
  for (const c of filters.conditions) params.append("condition", c);
  if (filters.minPrice !== undefined) params.set("min", String(filters.minPrice));
  if (filters.maxPrice !== undefined) params.set("max", String(filters.maxPrice));
  if (filters.sort !== "newest") params.set("sort", filters.sort);
  return params.toString();
}

/** feedHref({ ...filters, category: "bikes" }) → "/?category=bikes" */
export function feedHref(filters: FeedFilters, base = "/") {
  const query = feedQuery(filters);
  return query ? `${base}?${query}` : base;
}

/** What a ListingCard needs, ready to render (serializable, so it can cross to the client). */
export type FeedCard = {
  id: string;
  title: string;
  price: number;
  condition: ConditionLevel;
  status: "available" | "reserved" | "sold";
  meta: string;
  /** Save count (the heart). */
  likes: number;
  /** Chats that started about it, and views (one per person per day). Shown on the card when above zero. */
  chats: number;
  views: number;
  /** Has the current viewer saved it? false when logged out. */
  saved: boolean;
  /** The viewer's own listing (no heart button). */
  own: boolean;
  photoUrl: string | null;
};
