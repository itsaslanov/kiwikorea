import { describe, expect, it } from "vitest";
import { buildCapability, parseRoomEvent, parseUserEvent, roomChannel, toWire, userChannel } from "./protocol";

describe("parseUserEvent", () => {
  it("accepts the events our server sends", () => {
    expect(parseUserEvent({ name: "notification", data: {} })).toEqual({ type: "notification" });
    expect(parseUserEvent({ name: "chat", data: { roomId: "r1" } })).toEqual({ type: "chat", roomId: "r1" });
    expect(parseUserEvent({ name: "moderation", data: { status: "suspended" } })).toEqual({ type: "moderation", status: "suspended" });
  });

  it("drops anything a browser sent (it carries a clientId)", () => {
    expect(parseUserEvent({ name: "moderation", data: { status: "active" }, clientId: "mallory" })).toBeNull();
    expect(parseUserEvent({ name: "notification", data: {}, clientId: "mallory" })).toBeNull();
  });

  it("drops unknown or malformed events", () => {
    expect(parseUserEvent({ name: "moderation", data: { status: "admin" } })).toBeNull();
    expect(parseUserEvent({ name: "chat", data: { roomId: 42 } })).toBeNull();
    expect(parseUserEvent({ name: "chat", data: null })).toBeNull();
    expect(parseUserEvent({ name: "something", data: {} })).toBeNull();
    expect(parseUserEvent({})).toBeNull();
  });
});

describe("parseRoomEvent", () => {
  const other = "user-other";

  it("accepts server signals without a clientId", () => {
    expect(parseRoomEvent({ name: "message", data: { senderId: other } }, other)).toEqual({ type: "message", senderId: other });
    expect(parseRoomEvent({ name: "update", data: {} }, other)).toEqual({ type: "update" });
  });

  it("drops server signals sent by a browser, or without a sender", () => {
    expect(parseRoomEvent({ name: "message", data: { senderId: other }, clientId: other }, other)).toBeNull();
    expect(parseRoomEvent({ name: "update", data: {}, clientId: other }, other)).toBeNull();
    expect(parseRoomEvent({ name: "message", data: {} }, other)).toBeNull();
  });

  it("accepts typing only from the other person in the chat", () => {
    expect(parseRoomEvent({ name: "typing", data: { typing: true }, clientId: other }, other)).toEqual({ type: "typing", typing: true });
    expect(parseRoomEvent({ name: "typing", data: { typing: false }, clientId: other }, other)).toEqual({ type: "typing", typing: false });
    expect(parseRoomEvent({ name: "typing", data: { typing: true }, clientId: "someone-else" }, other)).toBeNull();
    expect(parseRoomEvent({ name: "typing", data: { typing: true } }, other)).toBeNull();
    expect(parseRoomEvent({ name: "typing", data: { typing: "yes" }, clientId: other }, other)).toBeNull();
  });
});

describe("buildCapability", () => {
  it("grants my own channel and the given rooms only, publish only where allowed", () => {
    expect(
      buildCapability("me", [
        { roomId: "r1", canPublish: true },
        { roomId: "r2", canPublish: false },
      ]),
    ).toEqual({
      [userChannel("me")]: ["subscribe"],
      [roomChannel("r1")]: ["subscribe", "publish"],
      [roomChannel("r2")]: ["subscribe"],
    });
  });

  it("never grants wildcards, presence or history", () => {
    const capability = buildCapability("me", [{ roomId: "r1", canPublish: true }]);
    expect(Object.keys(capability).some((k) => k.includes("*"))).toBe(false);
    expect(Object.values(capability).flat()).not.toContain("presence");
    expect(Object.values(capability).flat()).not.toContain("history");
  });
});

describe("toWire", () => {
  it("splits an event into the message name and its data", () => {
    expect(toWire({ type: "chat", roomId: "r1" })).toEqual({ name: "chat", data: { roomId: "r1" } });
    expect(toWire({ type: "notification" })).toEqual({ name: "notification", data: {} });
  });

  it("round-trips through the parser", () => {
    const wire = toWire({ type: "moderation", status: "warned" });
    expect(parseUserEvent(wire)).toEqual({ type: "moderation", status: "warned" });
  });
});
