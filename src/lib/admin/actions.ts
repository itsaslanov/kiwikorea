"use server";

import { refresh } from "next/cache";
import { ADMIN_COPY, MODERATION } from "@/constants/admin";
import { isModerationReason } from "@/constants/moderation";
import type { AdminActionType, Prisma } from "@/generated/prisma/client";
import { notifyWarning } from "@/lib/notifications/notify";
import { prisma } from "@/lib/prisma";
import type { AccountStatus } from "@/lib/realtime/protocol";
import { publishToUser } from "@/lib/realtime/server";
import { getSession } from "@/lib/session";
import { isAdminVerified } from "./step-up";

// Admin writes (A2 / A5 / A3). Every action: admin check → change + AdminAction log in ONE transaction
// (every admin action is written to the audit table).
const E = ADMIN_COPY.errors;
type Result = { ok: true } | { ok: false; error: string };

/** The acting admin: role admin AND a fresh step-up code on this session (same rule as requireAdmin). */
async function adminId(): Promise<string | null> {
  const session = await getSession();
  if (session?.user.role !== "admin") return null;
  return (await isAdminVerified(session.session.id)) ? session.user.id : null;
}

const cleanNote = (note: unknown) => (typeof note === "string" ? note.trim().slice(0, 500) : "");
/** Only a known reason slug is kept; anything else = none (the user then sees the general banner text). */
const cleanReason = (reason: unknown) => (isModerationReason(reason) ? reason : null);

function log(admin: string, action: AdminActionType, targetType: "listing" | "user" | "review", targetId: string, targetLabel: string, note: string, reason: string | null = null) {
  return prisma.adminAction.create({ data: { adminId: admin, action, targetType, targetId, targetLabel, note, reason } });
}

type UserMove = "warn" | "suspend" | "ban" | "lift";

/** The user's new status. The reason (shown in their banner) is replaced with each action; lifting clears it. */
function userChange(move: UserMove, reason: string | null) {
  if (move === "warn") return { status: "warned" as const, suspendedUntil: null, moderationReason: reason };
  if (move === "suspend") return { status: "suspended" as const, suspendedUntil: new Date(Date.now() + MODERATION.suspendDays * 86_400_000), moderationReason: reason };
  if (move === "ban") return { status: "suspended" as const, suspendedUntil: null, moderationReason: reason };
  return { status: "active" as const, suspendedUntil: null, moderationReason: null };
}

const USER_ACTION: Record<UserMove, AdminActionType> = { warn: "warn_user", suspend: "suspend_user", ban: "ban_user", lift: "lift_suspension" };

/** A5 buttons: Warn user · Suspend 7 days · Ban user · Lift suspension. */
export async function moderateUser(userId: string, move: UserMove, note: string, reasonInput: string | null = null): Promise<Result> {
  if (!(move in USER_ACTION) || typeof userId !== "string") return { ok: false, error: E.generic };
  const admin = await adminId();
  if (!admin) return { ok: false, error: E.notAdmin };
  if (admin === userId) return { ok: false, error: E.self };
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, status: true, deletedAt: true } });
  if (!user || user.deletedAt) return { ok: false, error: E.notFound };
  // "Lift" on a warned user clears the warning; log it as that.
  const action = move === "lift" && user.status === "warned" ? "clear_warning" : USER_ACTION[move];
  const reason = move === "lift" ? null : cleanReason(reasonInput);

  const change = userChange(move, reason);
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: change }),
    log(admin, action, "user", userId, user.name, cleanNote(note), reason),
  ]);
  publishToUser(userId, { type: "moderation", status: change.status }); // their screen updates without a reload
  if (move === "warn") await notifyWarning(userId); // "You received a warning" (M33)
  refresh();
  return { ok: true };
}

/** A3 / A2: Hide listing · Unhide listing. */
export async function setListingHidden(listingId: string, hidden: boolean, note: string): Promise<Result> {
  if (typeof listingId !== "string" || typeof hidden !== "boolean") return { ok: false, error: E.generic };
  const admin = await adminId();
  if (!admin) return { ok: false, error: E.notAdmin };
  const listing = await prisma.listing.findUnique({ where: { id: listingId }, select: { title: true } });
  if (!listing) return { ok: false, error: E.notFound };

  await prisma.$transaction([
    prisma.listing.update({ where: { id: listingId }, data: hidden ? { hiddenAt: new Date(), hiddenReason: cleanNote(note) || "admin" } : { hiddenAt: null, hiddenReason: null } }),
    log(admin, hidden ? "hide_listing" : "unhide_listing", "listing", listingId, listing.title, cleanNote(note)),
  ]);
  refresh();
  return { ok: true };
}

/**
 * A2 decision on everything reported about one target:
 * dismiss (reports not valid; an auto-hidden listing comes back) · warn / suspend / ban the person · hide the listing.
 * All its open reports are closed (dismissed or resolved) together with the action.
 */
export async function decideReports(input: { type: "listing" | "user"; targetId: string; decision: "dismiss" | "warn" | "suspend" | "ban" | "hide"; note: string; reason?: string | null }): Promise<Result> {
  const { type, targetId, decision } = input;
  if ((type !== "listing" && type !== "user") || typeof targetId !== "string" || !["dismiss", "warn", "suspend", "ban", "hide"].includes(decision)) return { ok: false, error: E.generic };
  if (type === "user" && decision === "hide") return { ok: false, error: E.generic };
  const admin = await adminId();
  if (!admin) return { ok: false, error: E.notAdmin };
  const note = cleanNote(input.note);

  const listing = type === "listing" ? await prisma.listing.findUnique({ where: { id: targetId }, select: { id: true, title: true, sellerId: true, hiddenReason: true } }) : null;
  const userId = type === "listing" ? listing?.sellerId : targetId;
  const user = userId ? await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true } }) : null;
  if (!user || (type === "listing" && !listing)) return { ok: false, error: E.notFound };
  if (user.id === admin && decision !== "dismiss") return { ok: false, error: E.self };

  // A "user" target also covers reports about their messages (the A2 queue groups those under the person).
  const reportsWhere =
    type === "listing"
      ? { listingId: targetId, targetType: "listing" as const, status: "open" as const }
      : { reportedUserId: targetId, targetType: { in: ["user" as const, "message" as const] }, status: "open" as const };
  const now = new Date();
  const ops: Prisma.PrismaPromise<unknown>[] = [
    prisma.report.updateMany({ where: reportsWhere, data: { status: decision === "dismiss" ? "dismissed" : "resolved", resolvedAt: now } }),
  ];
  const label = type === "listing" ? listing!.title : user.name;
  let newStatus: AccountStatus | null = null; // set when the decision changes the person's account status

  if (decision === "dismiss") {
    if (listing?.hiddenReason === "auto") ops.push(prisma.listing.update({ where: { id: listing.id }, data: { hiddenAt: null, hiddenReason: null } }));
    ops.push(log(admin, "dismiss_report", type, targetId, label, note));
  } else if (decision === "hide") {
    if (!listing) return { ok: false, error: E.generic };
    ops.push(prisma.listing.update({ where: { id: listing.id }, data: { hiddenAt: now, hiddenReason: note || "admin" } }));
    ops.push(log(admin, "hide_listing", "listing", listing.id, listing.title, note));
  } else {
    const move: UserMove = decision;
    const reason = cleanReason(input.reason);
    const change = userChange(move, reason);
    newStatus = change.status;
    ops.push(prisma.user.update({ where: { id: user.id }, data: change }));
    ops.push(log(admin, USER_ACTION[move], "user", user.id, user.name, note, reason));
  }

  await prisma.$transaction(ops);
  if (newStatus) publishToUser(user.id, { type: "moderation", status: newStatus });
  if (decision === "warn") await notifyWarning(user.id);
  refresh();
  return { ok: true };
}

/** A6: Hide / Unhide a review. Hidden reviews leave the profile list and the rating average. */
export async function setReviewHidden(reviewId: string, hidden: boolean, note: string): Promise<Result> {
  if (typeof reviewId !== "string" || typeof hidden !== "boolean") return { ok: false, error: E.generic };
  const admin = await adminId();
  if (!admin) return { ok: false, error: E.notAdmin };
  const review = await prisma.review.findUnique({ where: { id: reviewId }, select: { reviewer: { select: { name: true } }, reviewee: { select: { name: true } } } });
  if (!review) return { ok: false, error: E.notFound };

  await prisma.$transaction([
    prisma.review.update({ where: { id: reviewId }, data: { hiddenAt: hidden ? new Date() : null } }),
    log(admin, hidden ? "hide_review" : "unhide_review", "review", reviewId, `${review.reviewer.name} → ${review.reviewee.name}`, cleanNote(note)),
  ]);
  refresh();
  return { ok: true };
}
