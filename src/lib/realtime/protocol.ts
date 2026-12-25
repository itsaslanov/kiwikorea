// Realtime protocol: channel names, events and their validation. Shared by server and browser (no Prisma, no SDK).
//
// Channels
//   user:<userId>  private to that user. Only our server publishes: notification badge, chat list, account status.
//   room:<roomId>  the chat's buyer + seller. Our server publishes "message" / "update"; members publish "typing".
//
// Payloads are signals, never content: the browser re-fetches through the existing server actions, which do the
// permission checks. Ably stamps every message from a browser with the clientId from its token (the user id), so
// "no clientId" means our server sent it, and a typing event can't be forged for another person.

export type AccountStatus = "active" | "warned" | "suspended";

export type UserEvent =
  | { type: "notification" }
  | { type: "chat"; roomId: string }
  | { type: "moderation"; status: AccountStatus };

export type RoomEvent =
  /** A new message or offer, and who sent it (clears their typing indicator). */
  | { type: "message"; senderId: string }
  /** Something already shown changed: edit, delete, offer reply, read receipt. */
  | { type: "update" }
  /** The other person started or stopped typing. */
  | { type: "typing"; typing: boolean };

/** Events only our server may publish (browsers may publish typing only). */
export type ServerRoomEvent = Exclude<RoomEvent, { type: "typing" }>;

export const userChannel = (userId: string) => `user:${userId}`;
export const roomChannel = (roomId: string) => `room:${roomId}`;

/** What arrives from the SDK, reduced to the parts we read. */
export type InboundSignal = { name?: string | null; data?: unknown; clientId?: string | null };

const STATUSES: readonly AccountStatus[] = ["active", "warned", "suspended"];
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const fromServer = (msg: InboundSignal) => !msg.clientId;

/** A user-channel message as a typed event, or null when it's malformed or wasn't sent by our server. */
export function parseUserEvent(msg: InboundSignal): UserEvent | null {
  if (!fromServer(msg)) return null;
  const data = isRecord(msg.data) ? msg.data : {};
  switch (msg.name) {
    case "notification":
      return { type: "notification" };
    case "chat":
      return typeof data.roomId === "string" ? { type: "chat", roomId: data.roomId } : null;
    case "moderation":
      return STATUSES.includes(data.status as AccountStatus) ? { type: "moderation", status: data.status as AccountStatus } : null;
    default:
      return null;
  }
}

/**
 * A room-channel message as a typed event. Server signals must come from our server; typing must come from
 * `otherUserId` (the other person in this chat), anything else is dropped.
 */
export function parseRoomEvent(msg: InboundSignal, otherUserId: string): RoomEvent | null {
  if (msg.name === "message") {
    const senderId = isRecord(msg.data) ? msg.data.senderId : undefined;
    return fromServer(msg) && typeof senderId === "string" ? { type: "message", senderId } : null;
  }
  if (msg.name === "update") return fromServer(msg) ? { type: "update" } : null;
  if (msg.name === "typing") {
    if (msg.clientId !== otherUserId || !isRecord(msg.data) || typeof msg.data.typing !== "boolean") return null;
    return { type: "typing", typing: msg.data.typing };
  }
  return null;
}

/** The SDK's message name + data for an event we publish. */
export function toWire(event: UserEvent | RoomEvent): { name: string; data: Record<string, unknown> } {
  const { type, ...data } = event;
  return { name: type, data };
}

export type RoomGrant = { roomId: string; canPublish: boolean };

/**
 * Token capability: subscribe to my own channel, plus each granted room (publish = typing, only when I may chat
 * there). Nothing else: no wildcards, no presence or history.
 */
export function buildCapability(userId: string, rooms: RoomGrant[]): Record<string, Array<"subscribe" | "publish">> {
  const capability: Record<string, Array<"subscribe" | "publish">> = { [userChannel(userId)]: ["subscribe"] };
  for (const room of rooms) capability[roomChannel(room.roomId)] = room.canPublish ? ["subscribe", "publish"] : ["subscribe"];
  return capability;
}
