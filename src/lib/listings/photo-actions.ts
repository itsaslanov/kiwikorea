"use server";

import { LINK_KAKAO_COPY } from "@/constants/auth";
import { LISTING_LIMITS } from "@/constants/listings";
import { canSell } from "@/lib/account/kakao";
import { rateLimit } from "@/lib/rate-limit";
import { getSession } from "@/lib/session";
import { ownsPhotoKey, photoKeyPrefix } from "./photo-keys";
import { PHOTO_CONTENT_TYPES, deleteObjects, isPhotoContentType, presignUpload, thumbKeyFor } from "@/lib/storage";

// Photo uploads for the sell form. Flow:
// 1. Browser compresses each photo (full + thumbnail) and asks here for upload URLs.
// 2. We check the user + file sizes/types, pick the object keys, and return presigned PUT URLs.
// 3. Browser uploads directly to storage, then submits only the keys with the listing form.
// 4. createListing checks the keys belong to this user and exist, then saves them.

type UploadRequest = { contentType: string; size: number; thumbSize: number };
export type PhotoUpload = { key: string; url: string; thumbUrl: string };

export async function requestPhotoUploads(files: UploadRequest[]): Promise<{ uploads?: PhotoUpload[]; error?: string }> {
  const session = await getSession();
  if (!session) return { error: "Please log in again." };
  if (session.user.status === "suspended") return { error: "Suspended accounts can't upload photos." };

  if (!Array.isArray(files) || files.length === 0 || files.length > LISTING_LIMITS.photosMax) {
    return { error: `You can add up to ${LISTING_LIMITS.photosMax} photos.` };
  }
  for (const f of files) {
    if (typeof f !== "object" || f === null) return { error: "This photo is too large or not a supported image." };
    const sizesOk =
      Number.isInteger(f.size) && f.size > 0 && f.size <= LISTING_LIMITS.photoMaxBytes &&
      Number.isInteger(f.thumbSize) && f.thumbSize > 0 && f.thumbSize <= LISTING_LIMITS.thumbMaxBytes;
    if (!isPhotoContentType(f.contentType) || !sizesOk) return { error: "This photo is too large or not a supported image." };
  }
  // Listing photos are only useful to someone who may post (same rule as createListing); without this check an
  // account that can't sell could still fill the storage bucket.
  if (!(await canSell(session.user.id))) return { error: LINK_KAKAO_COPY.requiredToSell };
  const limit = await rateLimit("photoUpload", { userId: session.user.id });
  if (!limit.ok) return { error: limit.error };

  const uploads = await Promise.all(
    files.map(async (f) => {
      const type = f.contentType as keyof typeof PHOTO_CONTENT_TYPES;
      const key = `${photoKeyPrefix(session.user.id)}${crypto.randomUUID()}.${PHOTO_CONTENT_TYPES[type]}`;
      const [url, thumbUrl] = await Promise.all([presignUpload(key, type, f.size), presignUpload(thumbKeyFor(key), type, f.thumbSize)]);
      return { key, url, thumbUrl };
    }),
  );
  return { uploads };
}

/** Removing a photo before posting deletes it (and its thumbnail) from storage. Own keys only. */
export async function discardPhotoUploads(keys: string[]) {
  const session = await getSession();
  if (!session || !Array.isArray(keys)) return;
  const mine = keys.filter((k) => ownsPhotoKey(session.user.id, k)).slice(0, LISTING_LIMITS.photosMax);
  await deleteObjects(mine.flatMap((k) => [k, thumbKeyFor(k)]));
}
