import { describe, expect, it } from "vitest";
import { feedHref, parseFeedFilters } from "./filters";

describe("parseFeedFilters", () => {
  it("reads valid filters from the URL", () => {
    const f = parseFeedFilters({ category: "bikes", condition: ["new", "good"], min: "1000", max: "50000", city: "busan", district: "Haeundae-gu", sort: "newest" });
    expect(f).toMatchObject({ category: "bikes", conditions: ["new", "good"], minPrice: 1000, maxPrice: 50000, city: "busan", district: "Haeundae-gu" });
  });

  it("ignores anything invalid instead of failing", () => {
    const f = parseFeedFilters({ category: "nope", condition: "mint", min: "-5", max: "abc", city: "busan", district: "Mapo-gu", sort: "random", seller: "x" });
    expect(f).toEqual({ q: undefined, seller: undefined, city: "busan", district: undefined, category: undefined, conditions: [], minPrice: undefined, maxPrice: undefined, sort: "newest" });
  });

  it("tidies and limits the search text", () => {
    expect(parseFeedFilters({ q: "  desk   lamp " }).q).toBe("desk lamp");
    expect(parseFeedFilters({ q: "a".repeat(500) }).q).toHaveLength(100);
  });
});

describe("feedHref", () => {
  it("builds the URL back from filters", () => {
    expect(feedHref({ conditions: [], sort: "newest", category: "bikes" })).toBe("/?category=bikes");
    expect(feedHref({ conditions: [], sort: "newest" })).toBe("/");
  });
});
