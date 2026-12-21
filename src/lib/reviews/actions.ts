"use server";

import { redirect } from "next/navigation";
import { REVIEW_COPY, REVIEW_LIMITS, isReviewTag } from "@/constants/reviews";
import { notifyReviewReceived } from "@/lib/notifications/notify";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { getSession } from "@/lib/session";
import { getReviewableDeal } from "./queries";

// Leave a review (M5). Order: validate input → session + status → eligibility → write.
export async function submitReview(input: { listingId: string; rating: number; tags: string[]; body: string }): Promise<{ ok: false; error: string } | never> {
  const rating = Number(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { ok: false, error: REVIEW_COPY.pickStars };
  const tags = [...new Set(Array.isArray(input.tags) ? input.tags.filter(isReviewTag) : [])];
  const body = typeof input.body === "string" ? input.body.trim() : "";
  if (body.length > REVIEW_LIMITS.bodyMax) return { ok: false, error: `Keep it under ${REVIEW_LIMITS.bodyMax} characters.` };

  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(`/reviews/new?listing=${input.listingId}`)}`);
  if (session.user.status === "suspended" || session.user.deletionRequestedAt) return { ok: false, error: REVIEW_COPY.notAllowed };

  const deal = await getReviewableDeal(input.listingId, session.user.id);
  if (!deal) return { ok: false, error: REVIEW_COPY.notAllowed };
  if (deal.alreadyReviewed) return { ok: false, error: REVIEW_COPY.already };
  const limit = await rateLimit("review", { userId: session.user.id });
  if (!limit.ok) return { ok: false, error: limit.error };

  let reviewId: string;
  try {
    ({ id: reviewId } = await prisma.review.create({
      data: { listingId: deal.listingId, reviewerId: session.user.id, revieweeId: deal.other.id, role: deal.role, rating, tags, body },
      select: { id: true },
    }));
  } catch {
    return { ok: false, error: REVIEW_COPY.already }; // unique (listing, reviewer): a double submit lands here
  }
  await notifyReviewReceived(reviewId, deal.other.id, session.user.id, deal.listingId);
  redirect(`/users/${deal.other.id}?tab=reviews`);
}
