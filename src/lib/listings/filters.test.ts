import { describe, expect, it } from "vitest";
import { LISTING_LIMITS } from "@/constants/listings";
import { addToBudgetDraft, budgetFilters, feedHref, formatBudgetDraft, parseBudgetInput, parseFeedFilters, type FeedFilters } from "./filters";

describe("formatBudgetDraft", () => {
  it("formats as you type, keeping digits only", () => {
    expect(formatBudgetDraft("")).toBe("");
    expect(formatBudgetDraft("1")).toBe("1");
    expect(formatBudgetDraft("130000")).toBe("130,000");
    expect(formatBudgetDraft("130,0005")).toBe("1,300,005");
    expect(formatBudgetDraft("₩ 75.000abc")).toBe("75,000");
    expect(formatBudgetDraft("000")).toBe("0");
    expect(formatBudgetDraft("0075")).toBe("75");
  });

  it("stops at the price limit's length", () => {
    expect(formatBudgetDraft("1234567890123")).toBe("123,456,789");
  });
});

describe("addToBudgetDraft", () => {
  it("adds to the typed amount (or to nothing) and caps at the price limit", () => {
    expect(addToBudgetDraft("", 10_000)).toBe("10,000");
    expect(addToBudgetDraft("75,000", 50_000)).toBe("125,000");
    expect(addToBudgetDraft("abc", 10_000)).toBe("10,000");
    expect(addToBudgetDraft(String(LISTING_LIMITS.priceMax), 10_000)).toBe(LISTING_LIMITS.priceMax.toLocaleString("en-US"));
  });
});

describe("budgetFilters", () => {
  const base: FeedFilters = { category: "bikes", city: "seoul", district: "Mapo-gu", conditions: ["good"], sort: "newest" };

  it("sets the budget as the max price, keeps the other filters and sorts most-for-the-money first", () => {
    expect(budgetFilters(base, 50_000)).toEqual({ ...base, maxPrice: 50_000, minPrice: undefined, sort: "price_desc" });
    expect(feedHref(budgetFilters(base, 50_000))).toBe("/?city=seoul&district=Mapo-gu&category=bikes&condition=good&max=50000&sort=price_desc");
  });

  it("supports a ₩0 budget (free items)", () => {
    expect(budgetFilters(base, 0)).toMatchObject({ maxPrice: 0, sort: "price_desc" });
  });

  it("keeps a minimum price that fits the budget and drops one that contradicts it", () => {
    expect(budgetFilters({ ...base, minPrice: 10_000 }, 50_000).minPrice).toBe(10_000);
    expect(budgetFilters({ ...base, minPrice: 80_000 }, 50_000).minPrice).toBeUndefined();
  });

  it("clearing removes the budget and undoes its sort, but not a sort the person chose", () => {
    expect(budgetFilters({ ...base, maxPrice: 50_000, sort: "price_desc" }, undefined)).toMatchObject({ maxPrice: undefined, sort: "newest" });
    expect(budgetFilters({ ...base, maxPrice: 50_000, sort: "price_asc" }, undefined)).toMatchObject({ maxPrice: undefined, sort: "price_asc" });
  });
});

describe("parseBudgetInput", () => {
  it("accepts what people type", () => {
    expect(parseBudgetInput("75000")).toBe(75_000);
    expect(parseBudgetInput("75,000")).toBe(75_000);
    expect(parseBudgetInput("₩ 75,000")).toBe(75_000);
    expect(parseBudgetInput("0")).toBe(0);
  });

  it("rejects empty, negative, decimal and too-large amounts", () => {
    for (const bad of ["", " ", "-100", "12.5", "abc", "1e5", String(LISTING_LIMITS.priceMax + 1)]) {
      expect(parseBudgetInput(bad)).toBeNull();
    }
    expect(parseBudgetInput(String(LISTING_LIMITS.priceMax))).toBe(LISTING_LIMITS.priceMax);
  });
});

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
