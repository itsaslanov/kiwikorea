"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { ListingStatus } from "@/generated/prisma/client";
import { MY_LISTINGS_COPY } from "@/constants/listings";
import { canSell } from "@/lib/account/kakao";
import { notifyPriceDrop, notifyReviewRequests } from "@/lib/notifications/notify";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { rateLimit } from "@/lib/rate-limit";
import { deleteObjects, objectExists, thumbKeyFor } from "@/lib/storage";
import { isValidArea } from "@/constants/areas";
import { reverseGeocode } from "@/lib/maps/naver";
import { parseListingForm, type ListingFormState, type ListingInput } from "./listing-input";
import { getBuyerCandidates, type BuyerCandidate } from "./deal";
import { ownsPhotoKey } from "./photo-keys";

// Listing writes. Order: validate input → check session + user status (+ ownership) → write.

const SUSPENDED = "Your account is suspended, so you can't change listings.";
const LINK_KAKAO_TO_SELL = "Link your Kakao account to start selling (Settings → Verification).";

/** Every photo needs BOTH files in storage: the full image and its thumbnail (cards show the thumbnail). */
async function photosUploaded(keys: string[]) {
  return (await Promise.all(keys.flatMap((k) => [objectExists(k), objectExists(thumbKeyFor(k))]))).every(Boolean);
}

/** The listing if the current user owns it (and it isn't deleted). */
async function findOwnListing(userId: string, id: string) {
  if (typeof id !== "string") return null;
  return prisma.listing.findFirst({
    where: { id, sellerId: userId, deletedAt: null },
    select: { id: true, status: true, price: true, hiddenAt: true, updatedAt: true, buyerId: true, soldAt: true, photos: { select: { key: true } } },
  });
}

/** Thrown inside the edit transaction when the listing changed after the form was opened. */
class StaleEditError extends Error {}
const STALE = "This listing was changed somewhere else (another tab or device). Reload the page and try again.";

/**
 * A meet-up place picked from search decides the listing's area (decided): its coordinates → city + district on the
 * server, overwriting what the form sent (the form shows the seller this before saving). Without coordinates, or when
 * Naver can't place them in one of our areas, the chosen area stays.
 */
async function withMeetSpotArea(input: ListingInput): Promise<ListingInput> {
  if (input.meetLat === null || input.meetLng === null) return input;
  const area = await reverseGeocode(input.meetLat, input.meetLng).catch(() => null);
  if (!area || !isValidArea(area.city, area.district)) return input;
  return { ...input, city: area.city, district: area.district };
}

/** Sell form (Figma M4 / D4). */
export async function createListing(_prev: ListingFormState, data: FormData): Promise<ListingFormState> {
  const parsed = parseListingForm(data);
  if (!parsed.ok) return { errors: parsed.errors, values: parsed.values };
  const { input, values } = parsed;

  const session = await getSession();
  if (!session) redirect("/login?next=/listings/new");
  if (session.user.status === "suspended") return { message: SUSPENDED, values };

  const userId = session.user.id;
  // Selling requires a linked Kakao account (the sell page shows "Link Kakao" first; this is the real check).
  if (!(await canSell(userId))) return { message: LINK_KAKAO_TO_SELL, values };
  if (!input.photoKeys.every((k) => ownsPhotoKey(userId, k)) || !(await photosUploaded(input.photoKeys))) {
    return { errors: { photos: "A photo didn't finish uploading. Remove it and try again." }, values };
  }
  const limit = await rateLimit("listingCreate", { userId });
  if (!limit.ok) return { message: limit.error, values };
  const { photoKeys, ...fields } = await withMeetSpotArea(input);
  const listing = await prisma.listing.create({
    data: { ...fields, sellerId: userId, photos: { create: photoKeys.map((key, position) => ({ key, position })) } },
    select: { id: true },
  });

  redirect(`/listings/${listing.id}`);
}

/** Edit form (Figma M28 / D25). Bound to the listing id: updateListing.bind(null, id). */
export async function updateListing(listingId: string, _prev: ListingFormState, data: FormData): Promise<ListingFormState> {
  const parsed = parseListingForm(data);
  if (!parsed.ok) return { errors: parsed.errors, values: parsed.values };
  const { input, values } = parsed;

  const session = await getSession();
  if (!session) redirect(`/login?next=/listings/${encodeURIComponent(listingId)}/edit`);
  if (session.user.status === "suspended") return { message: SUSPENDED, values };

  const listing = await findOwnListing(session.user.id, listingId);
  if (!listing) return { message: "This listing doesn't exist or isn't yours.", values };

  // Revision = updatedAt when the form was opened. Two saves of the same listing (two tabs) must not
  // both win: the older one could re-attach a photo the newer one already deleted from storage.
  const revision = new Date(String(data.get("revision") ?? ""));
  if (Number.isNaN(revision.getTime()) || revision.getTime() !== listing.updatedAt.getTime()) return { message: STALE, values };

  // Photos: keep ones already on this listing; new ones must be the user's own, fully uploaded.
  const current = new Set(listing.photos.map((p) => p.key));
  const added = input.photoKeys.filter((k) => !current.has(k));
  if (!added.every((k) => ownsPhotoKey(session.user.id, k)) || !(await photosUploaded(added))) {
    return { errors: { photos: "A photo didn't finish uploading. Remove it and try again." }, values };
  }

  const limit = await rateLimit("listingEdit", { userId: session.user.id });
  if (!limit.ok) return { message: limit.error, values };
  const { photoKeys, ...fields } = await withMeetSpotArea(input);
  try {
    await prisma.$transaction(async (tx) => {
      // Compare-and-set: only update if nobody saved since we read `listing` (updatedAt unchanged).
      const { count } = await tx.listing.updateMany({
        where: { id: listingId, sellerId: session.user.id, deletedAt: null, updatedAt: listing.updatedAt },
        data: fields,
      });
      if (count === 0) throw new StaleEditError();
      await tx.listingPhoto.deleteMany({ where: { listingId } });
      await tx.listingPhoto.createMany({ data: photoKeys.map((key, position) => ({ listingId, key, position })) });
    });
  } catch (e) {
    if (e instanceof StaleEditError) return { message: STALE, values };
    throw e;
  }

  // Only reached by the save that won, so `current` is exactly what it replaced.
  // Files of photos removed in this edit aren't used anywhere anymore (keys are unique per upload).
  const removed = [...current].filter((k) => !photoKeys.includes(k) && ownsPhotoKey(session.user.id, k));
  await deleteObjects(removed.flatMap((k) => [k, thumbKeyFor(k)])).catch(() => {});

  // Cheaper than before and still for sale: tell the people who saved it ("Price drop on a saved item").
  if (fields.price < listing.price && listing.status !== "sold" && !listing.hiddenAt) await notifyPriceDrop(listingId, session.user.id);

  redirect(`/listings/${listingId}`);
}

export type ManageResult = { ok: true } | { ok: false; error: string };

const STATUSES: ListingStatus[] = ["active", "reserved"];

/**
 * "Mark as reserved / active" (Figma M25 sheet, D22 row buttons, chat "Reserve").
 * Selling goes through markListingSold ("Who bought it?"). Leaving "sold" clears the buyer.
 * Once the deal has a review it's final (reviews need a sold listing with that buyer): the update only matches
 * a listing without reviews, in the same statement, so a review saved a moment earlier still blocks it.
 */
export async function setListingStatus(listingId: string, status: ListingStatus): Promise<ManageResult> {
  if (!STATUSES.includes(status)) return { ok: false, error: "Unknown status." };
  const session = await getSession();
  if (!session) return { ok: false, error: "Please log in again." };
  if (session.user.status === "suspended") return { ok: false, error: SUSPENDED };

  const listing = await findOwnListing(session.user.id, listingId);
  if (!listing) return { ok: false, error: "This listing doesn't exist or isn't yours." };

  const { count } = await prisma.listing.updateMany({
    where: { id: listingId, sellerId: session.user.id, deletedAt: null, reviews: { none: {} } },
    data: { status, buyerId: null, soldAt: null },
  });
  if (count === 0) return { ok: false, error: MY_LISTINGS_COPY.reviewedLocked };
  refresh();
  return { ok: true };
}

/** "Who bought it?" candidates for the M26 sheet (own listing only). */
export async function getBuyerCandidatesAction(listingId: string): Promise<{ ok: true; candidates: BuyerCandidate[] } | { ok: false; error: string }> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Please log in again." };
  const listing = await findOwnListing(session.user.id, listingId);
  if (!listing) return { ok: false, error: "This listing doesn't exist or isn't yours." };
  return { ok: true, candidates: await getBuyerCandidates(listingId, session.user.id) };
}

/**
 * "Mark as sold" (M26): buyerId = someone who chatted about this listing, or null for "Someone outside".
 * A buyer that isn't one of the listing's chats is rejected (can't pick a random user).
 * Reviewed deals are final: with reviews, only the buyer those reviews are with can be picked (all reviews must be
 * between the seller and that buyer), never another buyer or "outside". That also lets a listing that was un-sold
 * before the lock existed (buyer cleared, reviews kept) be marked sold to its real buyer again.
 */
export async function markListingSold(listingId: string, buyerId: string | null): Promise<ManageResult> {
  if (buyerId !== null && typeof buyerId !== "string") return { ok: false, error: "Pick a buyer." };
  const session = await getSession();
  if (!session) return { ok: false, error: "Please log in again." };
  if (session.user.status === "suspended") return { ok: false, error: SUSPENDED };

  const listing = await findOwnListing(session.user.id, listingId);
  if (!listing) return { ok: false, error: "This listing doesn't exist or isn't yours." };
  if (buyerId) {
    const candidates = await getBuyerCandidates(listingId, session.user.id);
    if (!candidates.some((c) => c.buyerId === buyerId)) return { ok: false, error: "Pick someone who chatted with you about this item." };
  }

  const { count } = await prisma.listing.updateMany({
    where: {
      id: listingId,
      sellerId: session.user.id,
      deletedAt: null,
      // `every` is also true when there are no reviews.
      reviews: buyerId ? { every: { OR: [{ reviewerId: buyerId }, { revieweeId: buyerId }] } } : { none: {} },
    },
    data: { status: "sold", buyerId, soldAt: listing.status === "sold" && listing.buyerId === buyerId ? listing.soldAt : new Date() },
  });
  if (count === 0) return { ok: false, error: MY_LISTINGS_COPY.reviewedOtherBuyer };
  // Sold to someone in the app (not already sold before): both are asked to leave a review.
  if (buyerId && listing.status !== "sold") await notifyReviewRequests(listingId, session.user.id, buyerId);
  refresh();
  return { ok: true };
}

/** "Delete listing": soft delete (never hard delete). Photos stay in storage. */
export async function deleteListing(listingId: string): Promise<ManageResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Please log in again." };

  const listing = await findOwnListing(session.user.id, listingId);
  if (!listing) return { ok: false, error: "This listing doesn't exist or isn't yours." };

  await prisma.listing.update({ where: { id: listingId }, data: { deletedAt: new Date() } });
  refresh();
  return { ok: true };
}
