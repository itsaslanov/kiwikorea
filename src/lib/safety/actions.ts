"use server";

import { refresh } from "next/cache";
import { REPORT_COPY, REPORT_LIMITS, isReportReason, type ReportKind } from "@/constants/reports";
import { MODERATION } from "@/constants/admin";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { getSession } from "@/lib/session";

// Reports (M11 / M12) + blocking. Order: validate input → session → target checks → write.
const E = REPORT_COPY.errors;
type Result = { ok: true } | { ok: false; error: string };

export async function submitReport(input: { kind: ReportKind; targetId: string; reason: string; details: string; alsoBlock?: boolean }): Promise<Result> {
  const kind = input.kind === "listing" || input.kind === "user" || input.kind === "message" ? input.kind : null;
  if (!kind || typeof input.targetId !== "string" || input.targetId.length > 64) return { ok: false, error: E.notFound };
  if (!isReportReason(kind, input.reason)) return { ok: false, error: REPORT_COPY.pickReason };
  const details = typeof input.details === "string" ? input.details.trim() : "";
  if (details.length > REPORT_LIMITS.detailsMax) return { ok: false, error: E.tooLong };

  const session = await getSession();
  if (!session) return { ok: false, error: E.login };
  const me = session.user.id;

  // Who is it about? (a listing report is about the listing's seller)
  let reportedUserId: string;
  let listingId: string | null = null;
  let messageSeq: bigint | null = null;
  if (kind === "message") {
    // Only a message someone else sent, in a chat I'm part of. targetId = the message seq.
    const seq = /^\d{1,18}$/.test(input.targetId) ? BigInt(input.targetId) : null;
    const message = seq
      ? await prisma.message.findFirst({
          where: { seq, room: { OR: [{ buyerId: me }, { sellerId: me }] } },
          select: { seq: true, senderId: true, room: { select: { listingId: true } } },
        })
      : null;
    if (!message) return { ok: false, error: E.notFound };
    reportedUserId = message.senderId;
    listingId = message.room.listingId;
    messageSeq = message.seq;
  } else if (kind === "listing") {
    const listing = await prisma.listing.findUnique({ where: { id: input.targetId }, select: { id: true, sellerId: true } });
    if (!listing) return { ok: false, error: E.notFound };
    reportedUserId = listing.sellerId;
    listingId = listing.id;
  } else {
    const user = await prisma.user.findUnique({ where: { id: input.targetId }, select: { id: true } });
    if (!user) return { ok: false, error: E.notFound };
    reportedUserId = user.id;
  }
  if (reportedUserId === me) return { ok: false, error: E.self };

  // Same reporter + same target while still open: no duplicate (a double tap or resubmit is fine).
  const open = await prisma.report.findFirst({
    where: { reporterId: me, targetType: kind, reportedUserId, listingId, messageSeq, status: "open" },
    select: { id: true },
  });
  let limitError: string | null = null;
  if (!open) {
    const limit = await rateLimit("report", { userId: me });
    if (limit.ok) {
      await prisma.report.create({ data: { reporterId: me, targetType: kind, reportedUserId, listingId, messageSeq, reason: input.reason, details } });
    } else {
      limitError = limit.error;
    }
  }
  // Only listing reports count towards auto-hiding a listing (a message report just names the chat's listing).
  if (!limitError && kind === "listing" && listingId) await autoHideIfNeeded(listingId);
  // "Also block" still applies when the report itself was over the limit: blocking only protects the reporter.
  if (input.alsoBlock) await upsertBlock(me, reportedUserId);
  return limitError ? { ok: false, error: limitError } : { ok: true };
}

/** Open reports from MODERATION.autoHideReporters different people hide the listing until an admin reviews it. */
async function autoHideIfNeeded(listingId: string) {
  const reporters = await prisma.report.groupBy({ by: ["reporterId"], where: { listingId, targetType: "listing", status: "open" } });
  if (reporters.length < MODERATION.autoHideReporters) return;
  await prisma.listing.updateMany({
    where: { id: listingId, hiddenAt: null },
    data: { hiddenAt: new Date(), hiddenReason: "auto" },
  });
}

async function upsertBlock(blockerId: string, blockedId: string) {
  await prisma.block.upsert({
    where: { blockerId_blockedId: { blockerId, blockedId } },
    create: { blockerId, blockedId },
    update: {},
  });
}

export async function blockUser(userId: string): Promise<Result> {
  if (typeof userId !== "string" || userId.length > 64) return { ok: false, error: E.notFound };
  const session = await getSession();
  if (!session) return { ok: false, error: E.login };
  if (userId === session.user.id) return { ok: false, error: E.self };
  if (!(await prisma.user.findUnique({ where: { id: userId }, select: { id: true } }))) return { ok: false, error: E.notFound };
  await upsertBlock(session.user.id, userId);
  refresh();
  return { ok: true };
}

export async function unblockUser(userId: string): Promise<Result> {
  if (typeof userId !== "string") return { ok: false, error: E.notFound };
  const session = await getSession();
  if (!session) return { ok: false, error: E.login };
  await prisma.block.deleteMany({ where: { blockerId: session.user.id, blockedId: userId } });
  refresh();
  return { ok: true };
}
