import { describe, expect, it } from "vitest";
import { formatListingPrice, formatPrice, formatTimeAgo } from "./format";

describe("formatPrice", () => {
  it("formats integer KRW with ₩ and commas", () => {
    expect(formatPrice(45000)).toBe("₩45,000");
    expect(formatPrice(1_250_000)).toBe("₩1,250,000");
  });
  it("shows Free for a giveaway", () => {
    expect(formatListingPrice(0)).toBe("Free");
    expect(formatListingPrice(25000)).toBe("₩25,000");
  });
});

describe("formatTimeAgo", () => {
  const now = new Date("2026-12-15T12:00:00Z");
  const ago = (ms: number) => new Date(now.getTime() - ms);
  const MIN = 60_000;

  it("uses short card labels", () => {
    expect(formatTimeAgo(ago(20_000), now)).toBe("now");
    expect(formatTimeAgo(ago(5 * MIN), now)).toBe("5m");
    expect(formatTimeAgo(ago(2 * 60 * MIN), now)).toBe("2h");
    expect(formatTimeAgo(ago(3 * 24 * 60 * MIN), now)).toBe("3d");
    expect(formatTimeAgo(ago(15 * 24 * 60 * MIN), now)).toBe("2w");
  });
  it("shows a date after 4 weeks", () => {
    expect(formatTimeAgo(new Date("2026-10-02T12:00:00Z"), now)).toBe("Oct 2");
  });
});
