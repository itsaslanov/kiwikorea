import { prisma } from "@/lib/prisma";
import { hitCounter, subjectKey, type RateLimitSubject } from "@/lib/rate-limit";

// Listing views (Karrot-style "views" next to saves and chats). Server only.
// One view per person per listing per day: logged-in people by user id, visitors by a hashed IP. The "seen today"
// marker is a short-lived counter in the RateLimit table (gone in the daily purge), so no viewing history is kept;
// the listing itself only stores the total.

export const VIEW_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Link previews, search crawlers and uptime checks: not people looking at an item. */
const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|kakaotalk-scrap|headless|lighthouse|monitor|curl|wget/i;

export function isBotUserAgent(userAgent: string | null | undefined) {
  return !userAgent || BOT_UA.test(userAgent);
}

export function viewKey(listingId: string, viewer: RateLimitSubject) {
  return `view|${listingId}|${subjectKey(viewer)}`;
}

export type ViewOutcome = "counted" | "seen-today" | "own" | "unavailable";

/**
 * Counts a view of this listing by this viewer, at most once per VIEW_WINDOW_MS.
 * Not counted: the seller's own views, deleted or hidden listings.
 */
export async function countListingView(listingId: string, viewer: RateLimitSubject, now = Date.now()): Promise<ViewOutcome> {
  const listing = await prisma.listing.findFirst({ where: { id: listingId, deletedAt: null, hiddenAt: null }, select: { sellerId: true } });
  if (!listing) return "unavailable";
  if ("userId" in viewer && viewer.userId === listing.sellerId) return "own";

  const { count } = await hitCounter(viewKey(listingId, viewer), VIEW_WINDOW_MS, now);
  if (count !== 1) return "seen-today";

  // Raw SQL on purpose: a Prisma update would bump the @updatedAt column, which the edit form uses to detect
  // "changed in another tab"; a buyer's view must not make the seller's open edit form fail.
  await prisma.$executeRaw`UPDATE "Listing" SET "viewCount" = "viewCount" + 1 WHERE "id" = ${listingId} AND "deletedAt" IS NULL`;
  return "counted";
}
