import { CHAT_CONFIG, CHAT_COPY } from "@/constants/chat";
import { formatListingPrice } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { publishToRoom, publishToUser } from "@/lib/realtime/server";
import { isBlockedBetween } from "@/lib/safety/blocks";
import { avatarUrl, publicUrl, thumbKeyFor } from "@/lib/storage";
import type { ChatListItem, ChatMessage, RoomPoll } from "./types";

// Chat reads. Server only. Every function checks that the user is part of the room.

type MessageRow = {
  seq: bigint;
  senderId: string;
  kind: "text" | "offer";
  body: string;
  offerAmount: number | null;
  offerStatus: "pending" | "accepted" | "declined" | null;
  clientId: string | null;
  createdAt: Date;
  editedAt: Date | null;
  deletedAt: Date | null;
};

export const messageSelect = {
  seq: true,
  senderId: true,
  kind: true,
  body: true,
  offerAmount: true,
  offerStatus: true,
  clientId: true,
  createdAt: true,
  editedAt: true,
  deletedAt: true,
} as const;

/** Browser shape. A deleted message loses its text here (the original stays only in Message.originalBody). */
export function toChatMessage({ deletedAt, editedAt, ...m }: MessageRow): ChatMessage {
  return {
    ...m,
    body: deletedAt ? "" : m.body,
    seq: Number(m.seq),
    createdAt: m.createdAt.toISOString(),
    editedAt: editedAt?.toISOString() ?? null,
    deleted: deletedAt !== null,
  };
}

/** The room if the user is its buyer or seller, else null. */
export async function getRoomForUser(roomId: string, userId: string) {
  if (typeof roomId !== "string") return null;
  const room = await prisma.chatRoom.findUnique({
    where: { id: roomId },
    include: {
      listing: {
        select: {
          id: true,
          title: true,
          price: true,
          negotiable: true,
          status: true,
          buyerId: true,
          deletedAt: true,
          photos: { where: { position: 0 }, take: 1, select: { key: true } },
        },
      },
      buyer: { select: { id: true, name: true, image: true, createdAt: true, deletedAt: true } },
      seller: { select: { id: true, name: true, image: true, createdAt: true, deletedAt: true } },
    },
  });
  if (!room || (room.buyerId !== userId && room.sellerId !== userId)) return null;
  return room;
}

export type RoomForUser = NonNullable<Awaited<ReturnType<typeof getRoomForUser>>>;

/**
 * Messages after `afterSeq` (0 = latest page), plus anything from the last few seconds again:
 * an insert that got a lower seq but committed a moment later would otherwise be skipped.
 * Also older messages that CHANGED since `changedSince` (the previous poll's serverTime): edits, deletes,
 * offers accepted / declined. The same overlap covers a change committed just after that poll.
 * The browser merges by seq, so repeats are harmless. Also records what the user has read.
 */
export async function pollRoom(room: RoomForUser, userId: string, afterSeq: number, changedSince: Date | null = null): Promise<RoomPoll> {
  const isBuyer = room.buyerId === userId;
  const serverTime = new Date();
  const overlapMs = CHAT_CONFIG.overlapSeconds * 1000;
  const recent = new Date(serverTime.getTime() - overlapMs);
  const changed = changedSince ? new Date(Math.min(changedSince.getTime(), serverTime.getTime()) - overlapMs) : recent;

  const rows =
    afterSeq > 0
      ? await prisma.message.findMany({
          where: {
            roomId: room.id,
            OR: [{ seq: { gt: BigInt(afterSeq) } }, { createdAt: { gte: recent } }, { updatedAt: { gte: changed } }],
          },
          orderBy: { seq: "asc" },
          take: CHAT_CONFIG.roomPageSize * 2,
          select: messageSelect,
        })
      : (
          await prisma.message.findMany({
            where: { roomId: room.id },
            orderBy: { seq: "desc" },
            take: CHAT_CONFIG.roomPageSize,
            select: messageSelect,
          })
        ).reverse();

  // Mark as read up to the newest message we just returned (only moves forward).
  const last = rows.at(-1);
  const newest = last?.seq;
  const myRead = isBuyer ? room.buyerLastReadSeq : room.sellerLastReadSeq;
  if (newest !== undefined && newest > myRead) {
    await prisma.chatRoom.update({
      where: { id: room.id },
      data: isBuyer ? { buyerLastReadSeq: newest } : { sellerLastReadSeq: newest },
    });
    // Live: I just read something THEY sent → their "Read" receipt + the unread count in my other tabs.
    // (Reading only my own new message changes nothing for them: they already got its "message" signal.)
    if (last && last.senderId !== userId) {
      publishToRoom(room.id, { type: "update" });
      publishToUser(userId, { type: "chat", roomId: room.id });
    }
  }

  const reviewed = await prisma.review.findUnique({
    where: { listingId_reviewerId: { listingId: room.listingId, reviewerId: userId } },
    select: { id: true },
  });
  const fresh = await prisma.chatRoom.findUnique({
    where: { id: room.id },
    select: {
      buyerLastReadSeq: true,
      sellerLastReadSeq: true,
      buyerMuted: true,
      sellerMuted: true,
      listing: { select: { status: true, buyerId: true } },
    },
  });
  return {
    messages: rows.map(toChatMessage),
    serverTime: serverTime.toISOString(),
    muted: (isBuyer ? fresh?.buyerMuted : fresh?.sellerMuted) ?? false,
    otherLastReadSeq: Number((isBuyer ? fresh?.sellerLastReadSeq : fresh?.buyerLastReadSeq) ?? 0),
    listingStatus: fresh?.listing.status ?? room.listing.status,
    dealDone: (fresh?.listing.status ?? room.listing.status) === "sold" && (fresh?.listing.buyerId ?? room.listing.buyerId) === room.buyerId,
    reviewedByMe: !!reviewed,
    blocked: await isBlockedBetween(room.buyerId, room.sellerId),
  };
}

/** Chats list (M29): rooms with at least one message, newest first, with unread counts. */
export async function getChatList(userId: string): Promise<ChatListItem[]> {
  const rooms = await prisma.chatRoom.findMany({
    where: { OR: [{ buyerId: userId }, { sellerId: userId }], lastMessageAt: { not: null } },
    orderBy: { lastMessageAt: "desc" },
    take: CHAT_CONFIG.listPageSize,
    include: {
      listing: { select: { title: true, photos: { where: { position: 0 }, take: 1, select: { key: true } } } },
      buyer: { select: { name: true, image: true } },
      seller: { select: { name: true, image: true } },
      messages: { orderBy: { seq: "desc" }, take: 1, select: { kind: true, body: true, offerAmount: true, deletedAt: true } },
    },
  });
  if (rooms.length === 0) return [];

  // Unread = messages from the other person after my read position. One query for all rooms.
  const counts = await prisma.$queryRaw<Array<{ roomId: string; unread: number }>>`
    SELECT m."roomId", COUNT(*)::int AS unread
    FROM "Message" m
    JOIN "ChatRoom" r ON r.id = m."roomId"
    WHERE r.id = ANY(${rooms.map((r) => r.id)})
      AND m."senderId" <> ${userId}
      AND m.seq > CASE WHEN r."buyerId" = ${userId} THEN r."buyerLastReadSeq" ELSE r."sellerLastReadSeq" END
    GROUP BY m."roomId"`;
  const unread = new Map(counts.map((c) => [c.roomId, c.unread]));

  return rooms.map((r) => {
    const selling = r.sellerId === userId;
    const other = selling ? r.buyer : r.seller;
    const last = r.messages[0];
    const photo = r.listing.photos[0]?.key;
    return {
      roomId: r.id,
      role: selling ? "selling" : "buying",
      otherName: other.name || CHAT_COPY.deletedUser,
      otherAvatarUrl: avatarUrl(other.image),
      listingTitle: r.listing.title,
      listingThumbUrl: photo ? publicUrl(thumbKeyFor(photo)) : null,
      lastMessage: !last
        ? ""
        : last.kind === "offer"
          ? `${CHAT_COPY.offerTag}: ${formatListingPrice(last.offerAmount ?? 0)}`
          : last.deletedAt
            ? CHAT_COPY.deletedMessage
            : last.body,
      lastMessageAt: (r.lastMessageAt ?? r.createdAt).toISOString(),
      unread: unread.get(r.id) ?? 0,
    };
  });
}
