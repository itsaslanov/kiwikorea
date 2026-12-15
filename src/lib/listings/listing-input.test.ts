import { describe, expect, it } from "vitest";
import { parseListingForm } from "./listing-input";

function form(fields: Record<string, string | string[]>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    for (const v of [value].flat()) data.append(key, v);
  }
  return data;
}

const valid = {
  title: "IKEA desk",
  category: "furniture",
  price: "25,000",
  condition: "good",
  description: "Solid desk, small scratch on the left side.",
  city: "seoul",
  district: "Mapo-gu",
};

describe("parseListingForm", () => {
  it("accepts a valid listing and cleans the price", () => {
    const result = parseListingForm(form(valid));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.input.price).toBe(25000);
      expect(result.input.district).toBe("Mapo-gu");
    }
  });

  it("makes a free listing ₩0 and never negotiable", () => {
    const result = parseListingForm(form({ ...valid, price: "", free: "on", negotiable: "on" }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.input.price).toBe(0);
      expect(result.input.negotiable).toBe(false);
    }
  });

  it("reports every missing field", () => {
    const result = parseListingForm(form({}));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.errors).sort()).toEqual(["category", "city", "condition", "description", "price", "title"]);
    }
  });

  it("rejects unknown categories, conditions and districts", () => {
    const result = parseListingForm(form({ ...valid, category: "weapons", condition: "mint", district: "Gangnam" }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(["category", "condition", "district"]);
  });

  it("rejects too many photos and too-high prices", () => {
    const photos = Array.from({ length: 6 }, (_, i) => `listings/u/${i}.webp`);
    const result = parseListingForm(form({ ...valid, price: "500000000", photoKeys: photos }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.photos).toBeDefined();
      expect(result.errors.price).toBe("That price looks too high.");
    }
  });

  it("drops meet-up coordinates outside Korea", () => {
    const result = parseListingForm(form({ ...valid, meetSpot: "Hongdae Station", meetLat: "40.7", meetLng: "-74.0" }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.input.meetSpot).toBe("Hongdae Station");
      expect(result.input.meetLat).toBeNull();
    }
  });
});
