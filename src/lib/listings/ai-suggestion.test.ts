import { describe, expect, it } from "vitest";
import { LISTING_LIMITS } from "@/constants/listings";
import {
  normalizeCategory,
  normalizeCondition,
  parseListingSuggestion,
  parseListingSuggestionText,
  parsePrice,
} from "./ai-suggestion";

const valid = {
  title: "LG 그램 노트북 15인치",
  category: "electronics",
  price: 450000,
  condition: "GOOD",
  description: "사용감이 적고 화면에 문제 없습니다.",
};

describe("parseListingSuggestion", () => {
  it("accepts a complete suggestion and maps condition to the app's key", () => {
    expect(parseListingSuggestion(valid)).toEqual({
      title: "LG 그램 노트북 15인치",
      category: "electronics",
      price: 450000,
      condition: "good",
      description: "사용감이 적고 화면에 문제 없습니다.",
    });
  });

  it("reads uppercase keys (TITLE, PRICE, …)", () => {
    const res = parseListingSuggestion({
      TITLE: "자전거",
      CATEGORY: "bikes",
      PRICE: "80,000원",
      CONDITION: "FOR_PARTS",
      DESCRIPTION: "바퀴가 낡았습니다.",
    });
    expect(res).toEqual({
      title: "자전거",
      category: "bikes",
      price: 80000,
      condition: "for_parts",
      description: "바퀴가 낡았습니다.",
    });
  });

  it("fills only what it understands for category and condition, keeping the rest", () => {
    const res = parseListingSuggestion({ ...valid, category: "Home appliances", condition: "Mint" });
    expect(res?.category).toBe("electronics");
    expect(res?.condition).toBeNull();
    expect(res?.title).toBe(valid.title);
  });

  it("returns null when title, description or price can't be used", () => {
    expect(parseListingSuggestion({ ...valid, title: "   " })).toBeNull();
    expect(parseListingSuggestion({ ...valid, description: "" })).toBeNull();
    expect(parseListingSuggestion({ ...valid, price: -5 })).toBeNull();
    expect(parseListingSuggestion({ ...valid, price: "-5,000" })).toBeNull();
    expect(parseListingSuggestion({ ...valid, price: "free" })).toBeNull();
    expect(parseListingSuggestion({ ...valid, price: null })).toBeNull();
    expect(parseListingSuggestion(null)).toBeNull();
    expect(parseListingSuggestion([valid])).toBeNull();
  });

  it("truncates title and description to the listing limits", () => {
    const res = parseListingSuggestion({
      ...valid,
      title: "가".repeat(LISTING_LIMITS.titleMax + 20),
      description: "나".repeat(LISTING_LIMITS.descriptionMax + 50),
    });
    expect(res?.title).toHaveLength(LISTING_LIMITS.titleMax);
    expect(res?.description).toHaveLength(LISTING_LIMITS.descriptionMax);
  });

  it("normalizes whitespace in the title", () => {
    expect(parseListingSuggestion({ ...valid, title: "  LG   그램\n노트북  " })?.title).toBe("LG 그램 노트북");
  });

  it("allows a free item (price 0)", () => {
    expect(parseListingSuggestion({ ...valid, price: 0 })?.price).toBe(0);
  });
});

describe("parseListingSuggestionText", () => {
  it("parses plain JSON and a fenced JSON block", () => {
    expect(parseListingSuggestionText(JSON.stringify(valid))?.title).toBe(valid.title);
    expect(parseListingSuggestionText("```json\n" + JSON.stringify(valid) + "\n```")?.price).toBe(450000);
    expect(parseListingSuggestionText("Here you go:\n" + JSON.stringify(valid))?.category).toBe("electronics");
  });

  it("returns null for empty, malformed or non-object output", () => {
    expect(parseListingSuggestionText("")).toBeNull();
    expect(parseListingSuggestionText("not json")).toBeNull();
    expect(parseListingSuggestionText("{ broken")).toBeNull();
    expect(parseListingSuggestionText("[1,2,3]")).toBeNull();
  });
});

describe("normalizeCategory", () => {
  it("maps labels, slugs and Korean/English hints", () => {
    expect(normalizeCategory("Furniture")).toBe("furniture");
    expect(normalizeCategory("ELECTRONICS")).toBe("electronics");
    expect(normalizeCategory("Electronics > Laptops")).toBe("electronics");
    expect(normalizeCategory("주방용품")).toBe("kitchen");
    expect(normalizeCategory("자전거 용품")).toBe("bikes");
    expect(normalizeCategory("도서")).toBe("books");
    expect(normalizeCategory("coat")).toBe("clothing");
    expect(normalizeCategory("spaceship")).toBeNull();
    expect(normalizeCategory(42)).toBeNull();
  });
});

describe("normalizeCondition", () => {
  it("maps the prompt values and app keys, including 'for parts' spellings", () => {
    expect(normalizeCondition("NEW")).toBe("new");
    expect(normalizeCondition("Good")).toBe("good");
    expect(normalizeCondition("fair")).toBe("fair");
    expect(normalizeCondition("FOR_PARTS")).toBe("for_parts");
    expect(normalizeCondition("for parts")).toBe("for_parts");
    expect(normalizeCondition("used - good")).toBeNull();
    expect(normalizeCondition(undefined)).toBeNull();
  });
});

describe("parsePrice", () => {
  it("parses numbers and formatted KRW strings and clamps to the max", () => {
    expect(parsePrice(25000)).toBe(25000);
    expect(parsePrice(25000.4)).toBe(25000);
    expect(parsePrice("₩25,000")).toBe(25000);
    expect(parsePrice("25000원")).toBe(25000);
    expect(parsePrice(LISTING_LIMITS.priceMax + 1)).toBe(LISTING_LIMITS.priceMax);
    expect(parsePrice("abc")).toBeNull();
    expect(parsePrice(NaN)).toBeNull();
    expect(parsePrice(Infinity)).toBeNull();
    expect(parsePrice({})).toBeNull();
  });
});
