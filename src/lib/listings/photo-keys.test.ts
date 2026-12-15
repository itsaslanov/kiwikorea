import { describe, expect, it } from "vitest";
import { ownsPhotoKey, photoKeyPrefix } from "./photo-keys";

describe("ownsPhotoKey (users can only attach their own uploads)", () => {
  const me = "user_abc123";

  it("accepts the user's own key", () => {
    expect(ownsPhotoKey(me, `${photoKeyPrefix(me)}9f1c.webp`)).toBe(true);
  });
  it("rejects another user's key", () => {
    expect(ownsPhotoKey(me, "listings/user_other/9f1c.webp")).toBe(false);
  });
  it("rejects a user id that only starts the same way", () => {
    expect(ownsPhotoKey(me, "listings/user_abc1234/9f1c.webp")).toBe(false);
  });
  it("rejects path traversal", () => {
    expect(ownsPhotoKey(me, `listings/${me}/../user_other/9f1c.webp`)).toBe(false);
  });
  it("rejects non-strings and very long keys", () => {
    expect(ownsPhotoKey(me, 42)).toBe(false);
    expect(ownsPhotoKey(me, null)).toBe(false);
    expect(ownsPhotoKey(me, `listings/${me}/${"a".repeat(300)}.webp`)).toBe(false);
  });
});
