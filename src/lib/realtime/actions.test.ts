import { beforeEach, describe, expect, it, vi } from "vitest";
import { REALTIME } from "@/constants/realtime";
import type { RoomGrant } from "./protocol";

// getRealtimeToken: who gets a token, for which rooms, with which rights. Session, database, blocks, rate limit
// and the signing are mocked; the checks are the real ones.

const mocks = vi.hoisted(() => ({
  enabled: { current: true },
  session: { current: null as null | { user: { id: string; status: string; deletionRequestedAt: Date | null } } },
  limited: { current: false },
  blockedRooms: { current: new Set<string>() },
  findMany: vi.fn(),
  createTokenRequest: vi.fn(async (userId: string, rooms: RoomGrant[]) => ({
    keyName: "app.key",
    clientId: userId,
    capability: JSON.stringify(rooms),
    ttl: 1,
    timestamp: 1,
    nonce: "n",
    mac: "m",
  })),
}));

vi.mock("./server", () => ({
  isRealtimeEnabled: () => mocks.enabled.current,
  createTokenRequest: mocks.createTokenRequest,
}));
vi.mock("@/lib/session", () => ({ getSession: async () => mocks.session.current }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ ok: !mocks.limited.current }) }));
vi.mock("@/lib/prisma", () => ({ prisma: { chatRoom: { findMany: mocks.findMany } } }));
// Room "rX" in blockedRooms ↔ its buyer is "buyer-rX": blocked between that pair.
vi.mock("@/lib/safety/blocks", () => ({
  isBlockedBetween: async (a: string) => [...mocks.blockedRooms.current].some((room) => a === `buyer-${room}`),
}));

const { getRealtimeToken } = await import("./actions");

const room = (id: string, me: string) => ({ id, buyerId: `buyer-${id}`, sellerId: me });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.enabled.current = true;
  mocks.limited.current = false;
  mocks.blockedRooms.current = new Set();
  mocks.session.current = { user: { id: "me", status: "active", deletionRequestedAt: null } };
  mocks.findMany.mockResolvedValue([]);
});

describe("getRealtimeToken", () => {
  it("says 'disabled' when realtime isn't configured", async () => {
    mocks.enabled.current = false;
    expect(await getRealtimeToken([])).toEqual({ ok: false, reason: "disabled" });
    expect(mocks.createTokenRequest).not.toHaveBeenCalled();
  });

  it("refuses logged-out users and accounts scheduled for deletion", async () => {
    mocks.session.current = null;
    expect(await getRealtimeToken([])).toEqual({ ok: false, reason: "login" });
    mocks.session.current = { user: { id: "me", status: "active", deletionRequestedAt: new Date() } };
    expect(await getRealtimeToken([])).toEqual({ ok: false, reason: "login" });
    expect(mocks.createTokenRequest).not.toHaveBeenCalled();
  });

  it("refuses while rate limited", async () => {
    mocks.limited.current = true;
    expect(await getRealtimeToken([])).toEqual({ ok: false, reason: "limited" });
    expect(mocks.createTokenRequest).not.toHaveBeenCalled();
  });

  it("issues a token for my own channel only when no rooms are asked for", async () => {
    const res = await getRealtimeToken([]);
    expect(res).toMatchObject({ ok: true, userId: "me", rooms: [] });
    expect(mocks.findMany).not.toHaveBeenCalled();
    expect(mocks.createTokenRequest).toHaveBeenCalledWith("me", []);
  });

  it("only includes rooms I'm a member of, checked in the database query", async () => {
    mocks.findMany.mockResolvedValue([room("r1", "me")]);
    const res = await getRealtimeToken(["r1", "someone-elses-room"]);
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ["r1", "someone-elses-room"] }, OR: [{ buyerId: "me" }, { sellerId: "me" }] } }),
    );
    expect(res).toMatchObject({ ok: true, rooms: [{ roomId: "r1", canPublish: true }] });
  });

  it("lets suspended users listen but not publish (no typing)", async () => {
    mocks.session.current = { user: { id: "me", status: "suspended", deletionRequestedAt: null } };
    mocks.findMany.mockResolvedValue([room("r1", "me")]);
    expect(await getRealtimeToken(["r1"])).toMatchObject({ ok: true, rooms: [{ roomId: "r1", canPublish: false }] });
  });

  it("takes publish rights away in a chat with a block either way", async () => {
    mocks.blockedRooms.current = new Set(["r2"]);
    mocks.findMany.mockResolvedValue([room("r1", "me"), room("r2", "me")]);
    expect(await getRealtimeToken(["r1", "r2"])).toMatchObject({
      ok: true,
      rooms: [
        { roomId: "r1", canPublish: true },
        { roomId: "r2", canPublish: false },
      ],
    });
  });

  it("cleans the room list: strings only, no duplicates, at most REALTIME.maxRooms", async () => {
    const many = Array.from({ length: REALTIME.maxRooms + 3 }, (_, i) => `r${i}`);
    await getRealtimeToken([...many, "r0", 42, null, "", "x".repeat(65)]);
    const asked = mocks.findMany.mock.calls[0][0].where.id.in as string[];
    expect(asked).toEqual(many.slice(0, REALTIME.maxRooms));
  });

  it("treats a non-array as no rooms", async () => {
    expect(await getRealtimeToken("r1")).toMatchObject({ ok: true, rooms: [] });
    expect(mocks.findMany).not.toHaveBeenCalled();
  });
});
