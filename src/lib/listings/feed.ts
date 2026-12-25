import { shortAreaLabel } from "@/constants/areas";
import { FEED_PAGE_SIZE, SEARCH_LIMITS, type SortValue } from "@/constants/feed";
import type { Prisma } from "@/generated/prisma/client";
import { formatTimeAgo } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { getSavedIds } from "@/lib/favorites/queries";
import { getBlockedIds } from "@/lib/safety/blocks";
import { publicUrl, thumbKeyFor } from "@/lib/storage";
import type { FeedCard, FeedFilters } from "./filters";

// Server only (uses Prisma). Filters + URL helpers live in ./filters.ts.

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

export const cardSelect = {
  id: true,
  sellerId: true,
  title: true,
  price: true,
  condition: true,
  status: true,
  city: true,
  district: true,
  createdAt: true,
  viewCount: true,
  photos: { select: { key: true }, where: { position: 0 }, take: 1 },
  // Saves, and chats that actually started (a room with a message), counted in the same query as the cards.
  _count: { select: { favorites: true, chats: { where: { lastMessageAt: { not: null } } } } },
} satisfies Prisma.ListingSelect;

type CardRow = Prisma.ListingGetPayload<{ select: typeof cardSelect }>;

export function toCard(row: CardRow, now: Date, savedIds?: Set<string>, viewerId?: string | null): FeedCard {
  return {
    id: row.id,
    title: row.title,
    price: row.price,
    condition: row.condition,
    status: row.status === "active" ? "available" : row.status,
    meta: `${shortAreaLabel(row.city, row.district)} · ${formatTimeAgo(row.createdAt, now)}`,
    likes: row._count.favorites,
    chats: row._count.chats,
    views: row.viewCount,
    saved: savedIds?.has(row.id) ?? false,
    own: !!viewerId && row.sellerId === viewerId,
    photoUrl: row.photos[0] ? publicUrl(thumbKeyFor(row.photos[0].key)) : null, // cards use the ~400px thumbnail
  };
}

// Cursor = the sort value + id of the last item, so the next page starts right after it.
type Cursor = { v: string | number; id: string };

const encodeCursor = (c: Cursor) => Buffer.from(JSON.stringify(c)).toString("base64url");

function decodeCursor(raw: string | null | undefined): Cursor | null {
  if (!raw) return null;
  try {
    const c = JSON.parse(Buffer.from(raw, "base64url").toString());
    return typeof c?.id === "string" && (typeof c.v === "string" || typeof c.v === "number") ? c : null;
  } catch {
    return null;
  }
}

function orderAndCursor(sort: SortValue, cursor: Cursor | null) {
  if (sort === "newest") {
    const at = cursor ? new Date(cursor.v) : null;
    return {
      orderBy: [{ createdAt: "desc" }, { id: "desc" }] satisfies Prisma.ListingOrderByWithRelationInput[],
      after: at ? { OR: [{ createdAt: { lt: at } }, { createdAt: at, id: { lt: cursor!.id } }] } : {},
    };
  }
  const asc = sort === "price_asc";
  const v = Number(cursor?.v);
  return {
    orderBy: [{ price: asc ? "asc" : "desc" }, { id: asc ? "asc" : "desc" }] satisfies Prisma.ListingOrderByWithRelationInput[],
    after: cursor
      ? { OR: [{ price: asc ? { gt: v } : { lt: v } }, { price: v, id: asc ? { gt: cursor.id } : { lt: cursor.id } }] }
      : {},
  };
}

/**
 * Search words → every word must appear in the title OR the description (case-insensitive).
 * Prisma turns `contains` + insensitive into ILIKE '%word%', which the pg_trgm GIN indexes serve.
 * %, _ and \ are escaped so they match literally instead of acting as wildcards.
 */
function searchWhere(q?: string): Prisma.ListingWhereInput {
  const words = (q ?? "").split(" ").filter(Boolean).slice(0, SEARCH_LIMITS.maxWords);
  if (words.length === 0) return {};
  return {
    AND: words.map((word) => {
      const w = word.replace(/[\\%_]/g, "\\$&");
      return { OR: [{ title: { contains: w, mode: "insensitive" } }, { description: { contains: w, mode: "insensitive" } }] };
    }),
  };
}

/**
 * One page of the feed: active + reserved, not deleted, newest first by default.
 * Cursor pagination on (createdAt, id) or (price, id): no OFFSET, no COUNT(*).
 */
export async function getFeedPage(
  filters: FeedFilters,
  cursorRaw?: string | null,
  now = new Date(),
  viewerId?: string | null,
): Promise<{ items: FeedCard[]; nextCursor: string | null }> {
  const { orderBy, after } = orderAndCursor(filters.sort, decodeCursor(cursorRaw));
  // Blocked either way: neither side sees the other's listings (product rule).
  const blocked = await getBlockedIds(viewerId);

  const rows = await prisma.listing.findMany({
    where: {
      deletedAt: null,
      hiddenAt: null, // hidden by moderation
      status: { not: "sold" }, // matches the partial feed indexes
      ...searchWhere(filters.q),
      ...((filters.seller || blocked.length > 0) && {
        sellerId: { ...(filters.seller && { equals: filters.seller }), ...(blocked.length > 0 && { notIn: blocked }) },
      }),
      ...(filters.city && { city: filters.city }),
      ...(filters.district && { district: filters.district }),
      ...(filters.category && { category: filters.category }),
      ...(filters.conditions.length > 0 && { condition: { in: filters.conditions } }),
      ...((filters.minPrice !== undefined || filters.maxPrice !== undefined) && {
        price: { gte: filters.minPrice, lte: filters.maxPrice },
      }),
      ...after,
    },
    orderBy,
    take: FEED_PAGE_SIZE + 1, // one extra tells us whether there's a next page
    select: cardSelect,
  });

  const page = rows.slice(0, FEED_PAGE_SIZE);
  const last = page.at(-1);
  const nextCursor =
    rows.length > FEED_PAGE_SIZE && last
      ? encodeCursor({ v: filters.sort === "newest" ? last.createdAt.toISOString() : last.price, id: last.id })
      : null;

  const savedIds = await getSavedIds(viewerId, page.map((r) => r.id));
  return { items: page.map((r) => toCard(r, now, savedIds, viewerId)), nextCursor };
}
