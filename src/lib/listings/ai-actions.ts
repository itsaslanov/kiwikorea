"use server";

import { LINK_KAKAO_COPY } from "@/constants/auth";
import { LISTING_AI_COPY } from "@/constants/listing-ai";
import { LISTING_LIMITS } from "@/constants/listings";
import { canSell } from "@/lib/account/kakao";
import { rateLimit } from "@/lib/rate-limit";
import { getSession } from "@/lib/session";
import { getObject, thumbKeyFor } from "@/lib/storage";
import { generateListingSuggestion, listingAiEnabled } from "./ai";
import type { ListingSuggestion } from "./ai-suggestion";
import { ownsPhotoKey } from "./photo-keys";

// AI listing assistant for the sell form (new listings). Same checks as photo uploads: the seller must be logged in,
// allowed to sell (Kakao linked) and under the AI rate limit; only their own uploaded photos are analyzed.
// The photos stay in storage; the server sends the small thumbnails to the vision model for this one request.

export type SuggestListingResult =
  | { ok: true; suggestion: ListingSuggestion }
  | { ok: false; error: string };

function mimeTypeFor(key: string): "image/webp" | "image/jpeg" {
  const lower = key.toLowerCase();
  return lower.endsWith(".jpg") || lower.endsWith(".jpeg") ? "image/jpeg" : "image/webp";
}

export async function suggestListingFromPhotos(photoKeys: string[]): Promise<SuggestListingResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Please log in again." };
  if (session.user.status === "suspended") return { ok: false, error: "Suspended accounts can't post listings." };
  if (!(await canSell(session.user.id))) return { ok: false, error: LINK_KAKAO_COPY.requiredToSell };
  if (!listingAiEnabled()) return { ok: false, error: LISTING_AI_COPY.unavailable };

  if (!Array.isArray(photoKeys)) return { ok: false, error: LISTING_AI_COPY.badPhotos };
  const keys = [...new Set(photoKeys)].slice(0, LISTING_LIMITS.photosMax);
  if (keys.length === 0 || !keys.every((k) => ownsPhotoKey(session.user.id, k))) {
    return { ok: false, error: LISTING_AI_COPY.badPhotos };
  }

  const limit = await rateLimit("listingAi", { userId: session.user.id });
  if (!limit.ok) return { ok: false, error: limit.error };

  // Thumbnails (~400px, up to 300 KB) are enough to recognize the product and keep the request small; fall back to full.
  const images = await Promise.all(
    keys.map(async (key) => {
      const file = (await getObject(thumbKeyFor(key))) ?? (await getObject(key));
      if (!file) return null;
      return { data: Buffer.from(file.bytes).toString("base64"), mimeType: mimeTypeFor(key) };
    }),
  );
  const ready = images.filter((img): img is NonNullable<typeof img> => img !== null);
  if (ready.length === 0) return { ok: false, error: LISTING_AI_COPY.noImages };

  const suggestion = await generateListingSuggestion(ready);
  if (!suggestion) return { ok: false, error: LISTING_AI_COPY.providerFailed };
  return { ok: true, suggestion };
}
