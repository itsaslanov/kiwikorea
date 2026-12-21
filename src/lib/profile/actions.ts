"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getCity, isValidArea } from "@/constants/areas";
import { PROFILE_COPY, PROFILE_LIMITS } from "@/constants/profile";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { safeReturnTo } from "@/lib/return-to";
import { getSession } from "@/lib/session";
import { PHOTO_CONTENT_TYPES, deleteObjects, isPhotoContentType, objectExists, presignUpload } from "@/lib/storage";
import { avatarKeyPrefix, ownsAvatarKey } from "./avatar-keys";

// Profile writes: onboarding (M16 / D15) and account settings (M18 / D17, M19 edit name sheet).
// Order: validate input → check session + user status → write.

const E = PROFILE_COPY.errors;

function checkName(name: string) {
  if (name.length < PROFILE_LIMITS.nameMin) return E.nameShort;
  if (name.length > PROFILE_LIMITS.nameMax) return E.nameLong;
}

function checkArea(city: string, district: string | null) {
  if (!getCity(city)) return { city: E.city };
  if (!isValidArea(city, district)) return { district: E.district };
}

/** After the user row points at the new avatar: delete the previous uploaded file (not external Kakao/Google URLs). */
async function deleteOldAvatar(userId: string, oldImage: string | null | undefined, newKey: string | null) {
  if (oldImage && oldImage !== newKey && ownsAvatarKey(userId, oldImage)) {
    await deleteObjects([oldImage]).catch(() => {});
  }
}

/** Replace the user's avatar key, then delete the previous uploaded file. */
async function swapAvatar(userId: string, newKey: string | null) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { image: true } });
  await prisma.user.update({ where: { id: userId }, data: { image: newKey } });
  await deleteOldAvatar(userId, user?.image, newKey);
}

// ---------------------------------------------------------------------------
// Avatar upload (presigned PUT, same pattern as listing photos)
// ---------------------------------------------------------------------------

export async function requestAvatarUpload(file: { contentType: string; size: number }): Promise<{ key?: string; url?: string; error?: string }> {
  const session = await getSession();
  if (!session) return { error: "Please log in again." };
  if (!isPhotoContentType(file.contentType) || !Number.isInteger(file.size) || file.size <= 0 || file.size > PROFILE_LIMITS.avatarMaxBytes) {
    return { error: PROFILE_COPY.photoFailed };
  }
  const limit = await rateLimit("photoUpload", { userId: session.user.id });
  if (!limit.ok) return { error: limit.error };
  const key = `${avatarKeyPrefix(session.user.id)}${crypto.randomUUID()}.${PHOTO_CONTENT_TYPES[file.contentType]}`;
  return { key, url: await presignUpload(key, file.contentType, file.size) };
}

// ---------------------------------------------------------------------------
// Onboarding (M16 / D15)
// ---------------------------------------------------------------------------

export type OnboardingState = {
  errors?: Partial<Record<"name" | "city" | "district" | "agree" | "avatar", string>>;
  values?: Record<string, string>;
};

export async function completeOnboarding(_prev: OnboardingState, data: FormData): Promise<OnboardingState> {
  const values = Object.fromEntries([...data.entries()].map(([k, v]) => [k, String(v)]));
  const name = String(data.get("name") ?? "").trim();
  const city = String(data.get("city") ?? "").trim();
  const district = String(data.get("district") ?? "").trim() || null;
  const avatarKey = String(data.get("avatarKey") ?? "") || null;
  const agreed = data.get("agree") === "on";
  const next = safeReturnTo(String(data.get("next") ?? ""));

  const errors: OnboardingState["errors"] = {};
  const nameError = checkName(name);
  if (nameError) errors.name = nameError;
  Object.assign(errors, checkArea(city, district));
  if (!agreed) errors.agree = E.agree;
  if (Object.keys(errors).length > 0) return { errors, values };

  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(`/onboarding?next=${encodeURIComponent(next)}`)}`);
  if (avatarKey && (!ownsAvatarKey(session.user.id, avatarKey) || !(await objectExists(avatarKey)))) {
    return { errors: { avatar: E.avatar }, values };
  }

  // One update for the whole profile (avatar included); the old avatar file is removed only after it succeeds.
  const before = avatarKey ? await prisma.user.findUnique({ where: { id: session.user.id }, select: { image: true } }) : null;
  await prisma.user.update({
    where: { id: session.user.id },
    data: { name, city, district, termsAcceptedAt: new Date(), ...(avatarKey && { image: avatarKey }) },
  });
  if (avatarKey) await deleteOldAvatar(session.user.id, before?.image, avatarKey);

  redirect(next);
}

// ---------------------------------------------------------------------------
// Settings (M18 / D17)
// ---------------------------------------------------------------------------

export type ProfileResult = { ok: true } | { ok: false; error: string; field?: "city" | "district" };

export async function updateDisplayName(name: string): Promise<ProfileResult> {
  const value = typeof name === "string" ? name.trim() : "";
  const error = checkName(value);
  if (error) return { ok: false, error };

  const session = await getSession();
  if (!session) return { ok: false, error: "Please log in again." };
  await prisma.user.update({ where: { id: session.user.id }, data: { name: value } });
  refresh();
  return { ok: true };
}

export async function updateArea(city: string, district: string | null): Promise<ProfileResult> {
  const c = typeof city === "string" ? city : "";
  const d = typeof district === "string" && district ? district : null;
  const error = checkArea(c, d);
  if (error) return { ok: false, error: error.city ?? error.district ?? E.city, field: error.city ? "city" : "district" };

  const session = await getSession();
  if (!session) return { ok: false, error: "Please log in again." };
  await prisma.user.update({ where: { id: session.user.id }, data: { city: c, district: d } });
  refresh();
  return { ok: true };
}

export async function updateAvatar(key: string): Promise<ProfileResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Please log in again." };
  if (!ownsAvatarKey(session.user.id, key) || !(await objectExists(key))) return { ok: false, error: E.avatar };
  await swapAvatar(session.user.id, key);
  refresh();
  return { ok: true };
}
