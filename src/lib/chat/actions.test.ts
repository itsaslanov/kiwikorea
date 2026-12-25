import { beforeEach, describe, expect, it, vi } from "vitest";
import { CHAT_COPY } from "@/constants/chat";
import { REPORT_COPY } from "@/constants/reports";

// Server-side checks of the chat actions. The database, session, blocks and notifications are mocked; the room
// lookup (getRoomForUser, the membership check) is the real one, reading the mocked database.

const mocks = vi.hoisted(() => ({
  session: { current: null as null | { user: { id: string; status: string; deletionRequestedAt: Date | null } } },
  blocked: { current: false },
  prisma: {
    chatRoom: { findUnique: vi.fn(), update: vi.fn(), upsert: vi.fn() },
    message: { create: vi.fn(), update: vi.fn(), updateMany: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), findUniqueOrThrow: vi.fn() },
    listing: { findFirst: vi.fn() },
    $transaction: vi.fn(),
  },
  notify: { notifyChatMessage: vi.fn(), notifyOffer: vi.fn(), notifyOfferReply: vi.fn(), markChatNotificationRead: vi.fn() },
  realtime: { publishToRoom: vi.fn(), publishToUser: vi.fn(), publishToUsers: vi.fn() },
}));

vi.mock("@/lib/prisma", () => ({ prisma: mocks.prisma }));
vi.mock("@/lib/session", () => ({ getSession: async () => mocks.session.current }));
vi.mock("@/lib/safety/blocks", () => ({ isBlockedBetween: async () => mocks.blocked.current }));
vi.mock("@/lib/notifications/notify", () => mocks.notify);
vi.mock("@/lib/realtime/server", () => mocks.realtime);
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ ok: true }) }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`);
  },
}));

const actions = await import("./actions");

const ROOM = {
  id: "room-1",
  listingId: "listing-1",
  buyerId: "buyer",
  sellerId: "seller",
  buyerLastReadSeq: BigInt(0),
  sellerLastReadSeq: BigInt(0),
  listing: { id: "listing-1", title: "Desk", price: 10_000, negotiable: true, status: "active", buyerId: null, deletedAt: null, photos: [] },
  buyer: { id: "buyer", name: "Bee", image: null, createdAt: new Date(), deletedAt: null },
  seller: { id: "seller", name: "Sam", image: null, createdAt: new Date(), deletedAt: null },
};

function signIn(id: string) {
  mocks.session.current = { user: { id, status: "active", deletionRequestedAt: null } };
}

/** Nothing in the chat tables was written, and no live signal went out. */
function expectNoWrites() {
  const { message, chatRoom, $transaction } = mocks.prisma;
  for (const fn of [message.create, message.update, message.updateMany, chatRoom.update, chatRoom.upsert, $transaction]) {
    expect(fn).not.toHaveBeenCalled();
  }
  for (const fn of Object.values(mocks.realtime)) expect(fn).not.toHaveBeenCalled();
}

const messageRow = (over: Partial<Record<string, unknown>> = {}) => ({
  seq: BigInt(7),
  senderId: "buyer",
  kind: "text",
  body: "hi",
  offerAmount: null,
  offerStatus: null,
  clientId: null,
  createdAt: new Date(),
  editedAt: null,
  deletedAt: null,
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.blocked.current = false;
  mocks.prisma.chatRoom.findUnique.mockResolvedValue(ROOM);
});

describe("chat actions for someone outside the room", () => {
  beforeEach(() => signIn("outsider"));
  const notFound = { ok: false, error: CHAT_COPY.errors.notFound };

  it("can't send a message", async () => {
    expect(await actions.sendMessage("room-1", "client-0001", "hi")).toEqual(notFound);
    expectNoWrites();
  });

  it("can't make an offer in the room", async () => {
    expect(await actions.makeOffer({ roomId: "room-1", amount: 5000, note: "", clientId: "client-0001" })).toEqual(notFound);
    expectNoWrites();
  });

  it("can't accept or decline an offer", async () => {
    expect(await actions.respondToOffer("room-1", 7, "accepted")).toEqual(notFound);
    expectNoWrites();
  });

  it("can't edit or delete messages", async () => {
    const cantChange = { ok: false, error: CHAT_COPY.errors.cantChange };
    expect(await actions.editMessage("room-1", 7, "changed")).toEqual(cantChange);
    expect(await actions.deleteMessage("room-1", 7)).toEqual(cantChange);
    expect(mocks.prisma.message.findFirst).not.toHaveBeenCalled();
    expectNoWrites();
  });

  it("can't mute the room or read it", async () => {
    expect(await actions.setChatMuted("room-1", true)).toEqual(notFound);
    expect(await actions.pollRoomAction("room-1", 0)).toEqual(notFound);
    expect(mocks.prisma.message.findUnique).not.toHaveBeenCalled();
    expectNoWrites();
  });
});

describe("respondToOffer", () => {
  beforeEach(() => signIn("seller"));

  it("refuses while either person has blocked the other, and sends no notification", async () => {
    mocks.blocked.current = true;
    expect(await actions.respondToOffer("room-1", 7, "accepted")).toEqual({ ok: false, error: REPORT_COPY.chatBlocked });
    expect(mocks.prisma.message.updateMany).not.toHaveBeenCalled();
    expect(mocks.notify.notifyOfferReply).not.toHaveBeenCalled();
    expect(mocks.realtime.publishToRoom).not.toHaveBeenCalled();
  });

  it("sends no live signal when the offer was already answered or expired", async () => {
    mocks.prisma.message.updateMany.mockResolvedValue({ count: 0 });
    expect(await actions.respondToOffer("room-1", 7, "accepted")).toEqual({ ok: false, error: CHAT_COPY.errors.offerGone });
    expect(mocks.realtime.publishToRoom).not.toHaveBeenCalled();
  });

  it("only changes a pending offer from the other person in this room", async () => {
    mocks.prisma.message.updateMany.mockResolvedValue({ count: 1 });
    mocks.prisma.message.findUniqueOrThrow.mockResolvedValue(messageRow({ kind: "offer", body: "", offerAmount: 5000, offerStatus: "accepted" }));

    const res = await actions.respondToOffer("room-1", 7, "accepted");
    expect(res.ok).toBe(true);
    expect(mocks.prisma.message.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ seq: BigInt(7), roomId: "room-1", kind: "offer", offerStatus: "pending", senderId: { not: "seller" } }),
      }),
    );
    expect(mocks.notify.notifyOfferReply).toHaveBeenCalledWith("room-1", "buyer", "seller", BigInt(7));
    // Live: the room re-fetches, both chat lists refresh.
    expect(mocks.realtime.publishToRoom).toHaveBeenCalledWith("room-1", { type: "update" });
    expect(mocks.realtime.publishToUsers).toHaveBeenCalledWith(["buyer", "seller"], { type: "chat", roomId: "room-1" });
  });
});

describe("live signals after sending", () => {
  beforeEach(() => signIn("buyer"));

  it("a new message signals the room (with its sender) and both chat lists, without any message text", async () => {
    mocks.prisma.message.findUnique.mockResolvedValue(null); // not a retry
    mocks.prisma.$transaction.mockResolvedValue([messageRow()]);

    const res = await actions.sendMessage("room-1", "client-0001", "hi");
    expect(res.ok).toBe(true);
    expect(mocks.realtime.publishToRoom).toHaveBeenCalledWith("room-1", { type: "message", senderId: "buyer" });
    expect(mocks.realtime.publishToUsers).toHaveBeenCalledWith(["buyer", "seller"], { type: "chat", roomId: "room-1" });
    expect(JSON.stringify(mocks.realtime.publishToRoom.mock.calls)).not.toContain("hi");
  });

  it("nothing is signalled when the send is refused", async () => {
    mocks.blocked.current = true;
    expect(await actions.sendMessage("room-1", "client-0001", "hi")).toEqual({ ok: false, error: REPORT_COPY.chatBlocked });
    expectNoWrites();
  });
});
