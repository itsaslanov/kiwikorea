import type { InboundMessage, PubSubClient, TokenRequest } from "@ably/pubsub-device";
import { REALTIME } from "@/constants/realtime";
import { getRealtimeToken, type RealtimeToken } from "./actions";
import { parseRoomEvent, parseUserEvent, roomChannel, userChannel, type RoomEvent, type UserEvent } from "./protocol";

// One realtime connection per browser tab, shared by every screen. BROWSER ONLY (used from client components).
//
// Lifecycle: opens when the first screen subscribes, closes a moment after the last one unsubscribes (e.g. leaving
// the app shell for /login), and on logout. The Ably SDK is downloaded only after the server says realtime is on
// and the user is logged in, so visitors never load it. Tokens come from our server action, which re-checks the
// session and room membership on every renewal: a logged-out tab stops listening at its next renewal at the latest.
// Uses @ably/pubsub-device (a "device" connection, counted as one monthly active user). Ably requires a clientId on
// device connections under MAU pricing: our tokens always carry the user id.

type Connection = { client: PubSubClient; userId: string };

let connection: Promise<Connection | null> | null = null;
/** Realtime isn't configured on this deployment: don't ask again in this tab. */
let disabled = false;
let subscribers = 0;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
/** Rooms screens are listening to (ref-counted), and what the current token grants for them (true = may publish). */
const roomRefs = new Map<string, number>();
let grants = new Map<string, boolean>();
let authQueue: Promise<unknown> = Promise.resolve();

// --- connection state (for screens that slow their polling while connected) ---------------------------------

let connected = false;
const connectionListeners = new Set<() => void>();

function setConnected(value: boolean) {
  if (connected === value) return;
  connected = value;
  connectionListeners.forEach((listener) => listener());
}

export const isRealtimeConnected = () => connected;

export function onRealtimeConnectionChange(listener: () => void) {
  connectionListeners.add(listener);
  return () => void connectionListeners.delete(listener);
}

// --- tokens + connecting -----------------------------------------------------------------------------------

async function requestToken(): Promise<RealtimeToken> {
  const res = await getRealtimeToken([...roomRefs.keys()]);
  if (res.ok) grants = new Map(res.rooms.map((r) => [r.roomId, r.canPublish]));
  else if (res.reason === "disabled") disabled = true;
  return res;
}

function connect(): Promise<Connection | null> {
  if (disabled) return Promise.resolve(null);
  connection ??= (async () => {
    // Ask first, download the SDK second: logged-out visitors (or a deployment without a key) never load it.
    const first = await requestToken().catch(() => null);
    if (!first?.ok) {
      connection = null; // not logged in / limited right now: a later screen may try again
      return null;
    }
    const { createClient } = await import("@ably/pubsub-device");
    let firstToken: TokenRequest | null = first.tokenRequest;
    const client = createClient({
      echoMessages: false, // my own typing signals don't come back to me
      closeOnUnload: true,
      authCallback: (_params, callback) => {
        if (firstToken) {
          callback(null, firstToken);
          firstToken = null;
          return;
        }
        requestToken().then(
          (res) => {
            if (res.ok) return callback(null, res.tokenRequest);
            callback(res.reason, null);
            if (res.reason !== "limited") disconnectRealtime(); // logged out (or switched off) meanwhile
          },
          () => callback("token request failed", null),
        );
      },
    });
    client.connection.on((change) => setConnected(change.current === "connected"));
    // Account status changed (e.g. suspended): fetch a token with the new rights now, not at the next renewal.
    void client.channels
      .get(userChannel(first.userId))
      .subscribe("moderation", () => void client.auth.authorize().catch(() => undefined))
      .catch(() => undefined);
    return { client, userId: first.userId };
  })();
  return connection;
}

/** Close the connection now (logout). Screens still mounted re-subscribe when they mount again. */
export function disconnectRealtime() {
  clearTimeout(idleTimer);
  const closing = connection;
  connection = null;
  grants = new Map();
  setConnected(false);
  void closing?.then((c) => c?.client.close());
}

function retain() {
  subscribers++;
  clearTimeout(idleTimer);
}

function release() {
  subscribers--;
  if (subscribers <= 0) idleTimer = setTimeout(disconnectRealtime, REALTIME.idleCloseMs);
}

/** Get a token that covers this room (one re-auth at a time; the live connection keeps running). */
function ensureRoomGrant(c: Connection, roomId: string) {
  authQueue = authQueue.then(() => (grants.has(roomId) ? undefined : c.client.auth.authorize())).catch(() => undefined);
  return authQueue;
}

// --- subscriptions -----------------------------------------------------------------------------------------

/** My own channel: notification badge, chat list, account status. Returns the unsubscribe function. */
export function subscribeUser(listener: (event: UserEvent) => void): () => void {
  retain();
  let active = true;
  let stop = () => {};
  void connect().then((c) => {
    if (!c || !active) return;
    const channel = c.client.channels.get(userChannel(c.userId));
    const onMessage = (msg: InboundMessage) => {
      const event = parseUserEvent(msg);
      if (event) listener(event);
    };
    channel.subscribe(onMessage).catch(() => undefined);
    stop = () => channel.unsubscribe(onMessage);
  });
  return () => {
    active = false;
    stop();
    release();
  };
}

/** One chat room: new messages, changes, and the other person's typing. Returns the unsubscribe function. */
export function subscribeRoom(roomId: string, otherUserId: string, listener: (event: RoomEvent) => void): () => void {
  retain();
  roomRefs.set(roomId, (roomRefs.get(roomId) ?? 0) + 1);
  let active = true;
  let stop = () => {};
  void connect().then(async (c) => {
    if (!c) return;
    await ensureRoomGrant(c, roomId);
    if (!active || !grants.has(roomId)) return; // left already, or not my room
    const channel = c.client.channels.get(roomChannel(roomId));
    const onMessage = (msg: InboundMessage) => {
      const event = parseRoomEvent(msg, otherUserId);
      if (event) listener(event);
    };
    channel.subscribe(onMessage).catch(() => undefined);
    stop = () => channel.unsubscribe(onMessage);
  });
  return () => {
    active = false;
    stop();
    const left = (roomRefs.get(roomId) ?? 1) - 1;
    if (left > 0) roomRefs.set(roomId, left);
    else {
      roomRefs.delete(roomId);
      void connection?.then((c) => c?.client.channels.get(roomChannel(roomId)).detach()).catch(() => undefined);
    }
    release();
  };
}

/** Tell the other person I'm typing (or stopped). Dropped when this token may not publish there (blocked, suspended). */
export function publishTyping(roomId: string, typing: boolean) {
  if (!grants.get(roomId) || !connection) return;
  void connection.then((c) => c?.client.channels.get(roomChannel(roomId)).publish("typing", { typing })).catch(() => undefined);
}
