"use server";

import type { TokenRequest } from "@ably/pubsub-server";
import { REALTIME } from "@/constants/realtime";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { isBlockedBetween } from "@/lib/safety/blocks";
import { getSession } from "@/lib/session";
import type { RoomGrant } from "./protocol";
import { createTokenRequest, isRealtimeEnabled } from "./server";

// The browser's Ably authCallback. Runs on connect, before every token renewal and when a chat opens, so the
// session, room membership, blocks and suspension are checked again each time, on the server.

export type RealtimeToken =
  | { ok: true; userId: string; rooms: RoomGrant[]; tokenRequest: TokenRequest }
  | { ok: false; reason: "disabled" | "login" | "limited" };

function cleanRoomIds(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const ids = input.filter((id): id is string => typeof id === "string" && id.length > 0 && id.length <= 64);
  return [...new Set(ids)].slice(0, REALTIME.maxRooms);
}

export async function getRealtimeToken(roomIds: unknown): Promise<RealtimeToken> {
  if (!isRealtimeEnabled()) return { ok: false, reason: "disabled" };
  const wanted = cleanRoomIds(roomIds);

  const session = await getSession();
  if (!session || session.user.deletionRequestedAt) return { ok: false, reason: "login" };
  const me = session.user.id;
  if (!(await rateLimit("realtimeToken", { userId: me })).ok) return { ok: false, reason: "limited" };

  // Only rooms I'm part of; the rest are silently left out of the token.
  const rooms = wanted.length
    ? await prisma.chatRoom.findMany({ where: { id: { in: wanted }, OR: [{ buyerId: me }, { sellerId: me }] }, select: { id: true, buyerId: true, sellerId: true } })
    : [];
  // Typing (publish) only where I may chat: not suspended, no block either way. Everyone may still listen.
  const mayChat = session.user.status !== "suspended";
  const grants = await Promise.all(
    rooms.map(async (r) => ({ roomId: r.id, canPublish: mayChat && !(await isBlockedBetween(r.buyerId, r.sellerId)) })),
  );

  const signed = await createTokenRequest(me, grants);
  if (!signed) return { ok: false, reason: "disabled" };
  const { keyName, clientId, capability, ttl, timestamp, nonce, mac } = signed;
  return { ok: true, userId: me, rooms: grants, tokenRequest: { keyName, clientId, capability, ttl, timestamp, nonce, mac } };
}
