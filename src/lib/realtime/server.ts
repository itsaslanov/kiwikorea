import { createHttpClient, type PubSubHttpClient } from "@ably/pubsub-server";
import { after } from "next/server";
import { REALTIME } from "@/constants/realtime";
import { buildCapability, roomChannel, toWire, userChannel, type RoomGrant, type ServerRoomEvent, type UserEvent } from "./protocol";

// Realtime on the server (Ably HTTP client from @ably/pubsub-server). SERVER ONLY: holds the API key. Never import
// from a "use client" file. Authenticating with the key marks this traffic as server traffic, which Ably's MAU
// pricing doesn't count as users. Off until ABLY_API_KEY is set: publishing is then a no-op and screens keep polling.

let rest: PubSubHttpClient | null | undefined;

/**
 * The REST client, or null when realtime is off. A malformed key (the SDK throws on it) also means off, logged
 * once: a configuration mistake must never break the action that wanted to publish.
 */
function client(): PubSubHttpClient | null {
  if (rest === undefined) {
    const key = process.env.ABLY_API_KEY;
    try {
      rest = key ? createHttpClient({ key }) : null;
    } catch (e) {
      console.error('[realtime] ABLY_API_KEY is invalid (expected the full "appId.keyId:secret" key); realtime is off', e);
      rest = null;
    }
  }
  return rest;
}

export function isRealtimeEnabled() {
  return client() !== null;
}

/**
 * Publish after the response is sent (next/server `after`), so the action that caused it is never slowed down,
 * and its database write is committed before anyone re-fetches. A failure is logged, never thrown: the signal is a
 * bonus on top of polling.
 */
function publish(channel: string, event: UserEvent | ServerRoomEvent) {
  const { name, data } = toWire(event);
  const fail = (e: unknown) => console.error(`[realtime] publish ${name} to ${channel} failed`, e);
  try {
    const ably = client();
    if (!ably) return;
    after(async () => {
      try {
        await ably.channels.get(channel).publish(name, data);
      } catch (e) {
        fail(e);
      }
    });
  } catch (e) {
    fail(e); // e.g. called outside a request: never let a signal break the caller
  }
}

export function publishToUser(userId: string, event: UserEvent) {
  publish(userChannel(userId), event);
}

export function publishToUsers(userIds: string[], event: UserEvent) {
  for (const id of new Set(userIds)) publishToUser(id, event);
}

export function publishToRoom(roomId: string, event: ServerRoomEvent) {
  publish(roomChannel(roomId), event);
}

/** A signed token request for this user and these rooms (signed locally with the key; no network call), or null. */
export async function createTokenRequest(userId: string, rooms: RoomGrant[]) {
  const ably = client();
  if (!ably) return null;
  try {
    return await ably.auth.createTokenRequest({ clientId: userId, capability: buildCapability(userId, rooms), ttl: REALTIME.tokenTtlMs });
  } catch (e) {
    console.error("[realtime] token request signing failed", e);
    return null;
  }
}
