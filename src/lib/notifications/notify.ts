import { prisma } from "@/lib/prisma";
import { publishToUsers } from "@/lib/realtime/server";

// Creating notifications (server only). Called from the actions that cause them, AFTER their own write succeeded.
// A failure here never breaks that action: the message, review… is what matters, the notification is a bonus.
// Rows hold references only (no text): src/lib/notifications/queries.ts builds titles and previews when shown.
// Each change also sends a live "notification" signal to the people whose bell changed (no content).

async function safely(what: string, fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (e) {
    console.error(`[notifications] ${what} failed`, e);
  }
}

const ring = (...userIds: string[]) => publishToUsers(userIds, { type: "notification" });

/** The recipient muted this chat (D9 "Mute notifications"). */
async function isMuted(roomId: string, userId: string) {
  const room = await prisma.chatRoom.findUnique({ where: { id: roomId }, select: { buyerId: true, buyerMuted: true, sellerMuted: true } });
  if (!room) return true;
  return room.buyerId === userId ? room.buyerMuted : room.sellerMuted;
}

const roomKey = (roomId: string) => `room:${roomId}`;

/** New chat message: ONE notification per chat (decided), bumped to unread + top with each new message. */
export function notifyChatMessage(roomId: string, recipientId: string, actorId: string) {
  return safely("message", async () => {
    if (await isMuted(roomId, recipientId)) return;
    const groupKey = roomKey(roomId);
    await prisma.notification.upsert({
      where: { userId_groupKey: { userId: recipientId, groupKey } },
      create: { userId: recipientId, type: "message", groupKey, roomId, actorId },
      update: { readAt: null, actorId, updatedAt: new Date() },
    });
    ring(recipientId);
  });
}

/** Offer or counter-offer received. */
export function notifyOffer(roomId: string, recipientId: string, actorId: string, messageSeq: bigint) {
  return safely("offer", async () => {
    if (await isMuted(roomId, recipientId)) return;
    await prisma.notification.create({ data: { userId: recipientId, type: "offer", roomId, actorId, messageSeq } });
    ring(recipientId);
  });
}

/** My offer was accepted / declined (the offer message's status says which). */
export function notifyOfferReply(roomId: string, recipientId: string, actorId: string, messageSeq: bigint) {
  return safely("offer reply", async () => {
    if (await isMuted(roomId, recipientId)) return;
    await prisma.notification.create({ data: { userId: recipientId, type: "offer_reply", roomId, actorId, messageSeq } });
    ring(recipientId);
  });
}

/** Sold to a buyer in the app: both sides are asked to review each other. */
export function notifyReviewRequests(listingId: string, sellerId: string, buyerId: string) {
  return safely("review request", async () => {
    await prisma.notification.createMany({
      data: [
        { userId: sellerId, type: "review_request", listingId, actorId: buyerId },
        { userId: buyerId, type: "review_request", listingId, actorId: sellerId },
      ],
    });
    ring(sellerId, buyerId);
  });
}

/** Someone reviewed me. The request to review that deal is done for them, so it's marked read. */
export function notifyReviewReceived(reviewId: string, revieweeId: string, reviewerId: string, listingId: string) {
  return safely("review received", async () => {
    await prisma.$transaction([
      prisma.notification.create({ data: { userId: revieweeId, type: "review_received", reviewId, actorId: reviewerId } }),
      prisma.notification.updateMany({
        where: { userId: reviewerId, type: "review_request", listingId, readAt: null },
        data: { readAt: new Date() },
      }),
    ]);
    ring(revieweeId, reviewerId); // the reviewer's request was just marked read
  });
}

/** Price lowered: everyone who saved it, except people blocked either way. */
export function notifyPriceDrop(listingId: string, sellerId: string) {
  return safely("price drop", async () => {
    const savers = await prisma.favorite.findMany({
      where: {
        listingId,
        userId: { not: sellerId },
        user: { blocking: { none: { blockedId: sellerId } }, blockedBy: { none: { blockerId: sellerId } } },
      },
      select: { userId: true },
    });
    if (savers.length === 0) return;
    await prisma.notification.createMany({ data: savers.map((s) => ({ userId: s.userId, type: "price_drop" as const, listingId })) });
    ring(...savers.map((s) => s.userId));
  });
}

/** An admin warned me (settings shows the banner with the reason). */
export function notifyWarning(userId: string) {
  return safely("warning", async () => {
    await prisma.notification.create({ data: { userId, type: "warning" } });
    ring(userId);
  });
}

/** Opening a chat clears its message notification (the chat itself shows what's new). */
export function markChatNotificationRead(roomId: string, userId: string) {
  return safely("mark chat read", async () => {
    const { count } = await prisma.notification.updateMany({ where: { userId, groupKey: roomKey(roomId), readAt: null }, data: { readAt: new Date() } });
    if (count > 0) ring(userId); // my badge in other tabs (polls call this every time: only signal a real change)
  });
}
