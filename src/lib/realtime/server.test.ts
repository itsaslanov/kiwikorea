import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A realtime misconfiguration must never break the action that publishes. Uses the real Ably SDK (no network:
// a malformed key fails in the constructor) and runs `after` callbacks right away.

const afterCallbacks = vi.hoisted(() => [] as Array<() => unknown>);
vi.mock("next/server", () => ({ after: (fn: () => unknown) => void afterCallbacks.push(fn) }));

async function loadWithKey(key: string | undefined) {
  vi.resetModules();
  if (key === undefined) delete process.env.ABLY_API_KEY;
  else process.env.ABLY_API_KEY = key;
  return import("./server");
}

describe("realtime server", () => {
  const original = process.env.ABLY_API_KEY;
  let errors: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    afterCallbacks.length = 0;
    errors = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    errors.mockRestore();
    if (original === undefined) delete process.env.ABLY_API_KEY;
    else process.env.ABLY_API_KEY = original;
  });

  it("is off without a key: publishing does nothing, no token is signed", async () => {
    const server = await loadWithKey(undefined);
    expect(server.isRealtimeEnabled()).toBe(false);
    expect(() => server.publishToRoom("r1", { type: "update" })).not.toThrow();
    expect(afterCallbacks).toHaveLength(0);
    expect(await server.createTokenRequest("me", [])).toBeNull();
  });

  it("a malformed key (e.g. an account token pasted instead of the API key) turns realtime off instead of throwing", async () => {
    const server = await loadWithKey("eyJhbGciOiJIUzI1NiJ9.not-an-api-key");
    expect(() => server.publishToRoom("r1", { type: "message", senderId: "me" })).not.toThrow();
    expect(() => server.publishToUsers(["a", "b"], { type: "chat", roomId: "r1" })).not.toThrow();
    expect(server.isRealtimeEnabled()).toBe(false);
    expect(await server.createTokenRequest("me", [])).toBeNull();
    expect(afterCallbacks).toHaveLength(0);
    // Logged once with a hint, not on every publish.
    expect(errors).toHaveBeenCalledTimes(1);
    expect(String(errors.mock.calls[0][0])).toContain("ABLY_API_KEY is invalid");
  });

  it("with a well-formed key, signs a token locally for exactly the granted channels", async () => {
    const server = await loadWithKey("appid.keyid:c2VjcmV0LXNlY3JldC1zZWNyZXQ");
    expect(server.isRealtimeEnabled()).toBe(true);
    const signed = await server.createTokenRequest("me", [{ roomId: "r1", canPublish: false }]);
    expect(signed).toMatchObject({ keyName: "appid.keyid", clientId: "me" });
    expect(JSON.parse(signed!.capability)).toEqual({ "user:me": ["subscribe"], "room:r1": ["subscribe"] });
  });

  it("schedules publishing after the response instead of doing it inline", async () => {
    const server = await loadWithKey("appid.keyid:c2VjcmV0LXNlY3JldC1zZWNyZXQ");
    server.publishToRoom("r1", { type: "update" });
    server.publishToUsers(["a", "a", "b"], { type: "notification" });
    expect(afterCallbacks).toHaveLength(3); // duplicates collapsed: r1, a, b
  });
});
