// Pure helpers for the AI listing assistant: normalize and validate what the vision model returns.
// No Prisma or server env here, so tests (and shared types) can import it freely.
import { CATEGORIES, isCategorySlug, type CategorySlug } from "@/constants/categories";
import { CONDITIONS, type ConditionLevel } from "@/constants/condition";
import { LISTING_LIMITS } from "@/constants/listings";

export type ListingSuggestion = {
  title: string;
  /** Null when the model's category can't be matched to one of the app's fixed slugs. */
  category: CategorySlug | null;
  /** Whole KRW, 0–priceMax. 0 means free. */
  price: number;
  /** Null when the model's condition can't be matched to one of the four levels. */
  condition: ConditionLevel | null;
  description: string;
};

type RawObject = Record<string, unknown>;

// Fallbacks for a category written as a longer phrase ("Home appliances", "주방용품") instead of an exact value.
const CATEGORY_HINTS: Record<CategorySlug, RegExp> = {
  furniture: /furniture|가구|desk|chair|table|sofa|shelf|책상|의자|테이블|소파|선반/i,
  kitchen: /kitchen|주방|밥솥|냄비|접시|컵|조리|식기/i,
  bikes: /bike|bicycle|자전거/i,
  books: /book|도서|책|novel|comic|만화/i,
  clothing: /cloth|apparel|의류|옷|jacket|shirt|pants|coat|재킷|자켓|셔츠|바지|코트/i,
  electronics: /electronic|appliance|가전|전자|laptop|computer|phone|monitor|camera|노트북|컴퓨터|휴대폰|모니터|카메라/i,
};

/** Read a key from the model's JSON regardless of casing ("TITLE", "Title", "title"). */
function field(raw: RawObject, key: string): unknown {
  const lower = key.toLowerCase();
  for (const [k, v] of Object.entries(raw)) {
    if (k.toLowerCase() === lower) return v;
  }
  return undefined;
}

function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  if (!text) return null;
  return text.length > maxLength ? text.slice(0, maxLength).trim() : text;
}

export function normalizeCategory(value: unknown): CategorySlug | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text) return null;
  const lower = text.toLowerCase();
  if (isCategorySlug(lower)) return lower;
  const exact = CATEGORIES.find((c) => c.label.toLowerCase() === lower);
  if (exact) return exact.slug;
  const part = CATEGORIES.find((c) => lower.includes(c.slug) || lower.includes(c.label.toLowerCase()));
  if (part) return part.slug;
  for (const [slug, pattern] of Object.entries(CATEGORY_HINTS) as [CategorySlug, RegExp][]) {
    if (pattern.test(text)) return slug;
  }
  return null;
}

export function normalizeCondition(value: unknown): ConditionLevel | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();
  if (Object.hasOwn(CONDITIONS, lower)) return lower as ConditionLevel;
  const compact = raw.toUpperCase().replace(/[^A-Z]/g, "");
  switch (compact) {
    case "NEW":
      return "new";
    case "GOOD":
      return "good";
    case "FAIR":
      return "fair";
    case "FORPARTS":
      return "for_parts";
    default:
      return null;
  }
}

export function parsePrice(value: unknown): number | null {
  let num: number;
  if (typeof value === "number") {
    num = value;
  } else if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.startsWith("-")) return null;
    const match = trimmed.replace(/,/g, "").match(/\d+(?:\.\d+)?/);
    if (!match) return null;
    num = Number(match[0]);
  } else {
    return null;
  }
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.min(Math.round(num), LISTING_LIMITS.priceMax);
}

/** Validate + normalize the model's JSON object. Null when it can't be used at all (no title, description or price). */
export function parseListingSuggestion(raw: unknown): ListingSuggestion | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const obj = raw as RawObject;

  const title = cleanText(field(obj, "title"), LISTING_LIMITS.titleMax);
  const description = cleanText(field(obj, "description"), LISTING_LIMITS.descriptionMax);
  const price = parsePrice(field(obj, "price"));
  if (!title || !description || price === null) return null;

  return {
    title,
    category: normalizeCategory(field(obj, "category")),
    price,
    condition: normalizeCondition(field(obj, "condition")),
    description,
  };
}

/** Parse the model's text output: plain JSON or JSON wrapped in a markdown code fence. */
export function parseListingSuggestionText(text: string): ListingSuggestion | null {
  if (typeof text !== "string") return null;
  let body = text.trim();
  if (body.startsWith("```")) {
    body = body.replace(/^```[a-zA-Z]*\s*/, "").replace(/\s*```$/, "").trim();
  }
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return parseListingSuggestion(JSON.parse(body.slice(start, end + 1)));
  } catch {
    return null;
  }
}
