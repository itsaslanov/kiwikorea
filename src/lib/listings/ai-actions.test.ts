import { beforeEach, describe, expect, it, vi } from "vitest";
import { LINK_KAKAO_COPY } from "@/constants/auth";
import { LISTING_AI_COPY } from "@/constants/listing-ai";
import { LISTING_LIMITS } from "@/constants/listings";

// suggestListingFromPhotos: auth + sell gate, key ownership, rate limit, reading thumbnails, provider call.
// Session, Kakao check, rate limit, storage reads and the Gemini call are mocked.

const mocks = vi.hoisted(() => ({
  session: { current: null as null | { user: { id: string; status: string } } },
  canSell: { current: true },
  aiEnabled: { current: true },
  rateLimit: vi.fn<(name: string, subject: unknown) => Promise<{ ok: true } | { ok: false; error: string }>>(),
  getObject: vi.fn<(key: string) => Promise<{ bytes: Uint8Array; contentType: string } | null>>(),
  generate: vi.fn<(images: unknown) => Promise<unknown>>(),
}));

vi.mock("@/lib/session", () => ({ getSession: async () => mocks.session.current }));
vi.mock("@/lib/account/kakao", () => ({ canSell: async () => mocks.canSell.current }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: mocks.rateLimit }));
vi.mock("@/lib/storage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/storage")>()),
  getObject: mocks.getObject,
}));
vi.mock("./ai", () => ({
  listingAiEnabled: () => mocks.aiEnabled.current,
  generateListingSuggestion: mocks.generate,
}));

const { suggestListingFromPhotos } = await import("./ai-actions");

const suggestion = {
  title: "LG 그램 노트북 15인치",
  category: "electronics",
  price: 450000,
  condition: "good",
  description: "사용감이 적고 화면에 문제 없습니다.",
};

const thumb = "listings/user-1/photo_thumb.webp";
const photo = "listings/user-1/photo.webp";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.current = { user: { id: "user-1", status: "active" } };
  mocks.canSell.current = true;
  mocks.aiEnabled.current = true;
  mocks.rateLimit.mockResolvedValue({ ok: true });
  mocks.getObject.mockResolvedValue({ bytes: new Uint8Array([1, 2, 3]), contentType: "image/webp" });
  mocks.generate.mockResolvedValue(suggestion);
});

describe("suggestListingFromPhotos", () => {
  it("analyzes the seller's thumbnails and returns the suggestion", async () => {
    const res = await suggestListingFromPhotos([photo]);
    expect(res).toEqual({ ok: true, suggestion });
    expect(mocks.getObject).toHaveBeenCalledWith(thumb);
    expect(mocks.rateLimit).toHaveBeenCalledWith("listingAi", { userId: "user-1" });
    expect(mocks.generate).toHaveBeenCalledWith([{ data: "AQID", mimeType: "image/webp" }]);
  });

  it("dedupes keys, keeps at most the photo limit, and detects JPEG", async () => {
    const keys = [
      photo,
      photo,
      "listings/user-1/a.jpg",
      "listings/user-1/b.webp",
      "listings/user-1/c.webp",
      "listings/user-1/d.webp",
      "listings/user-1/e.webp",
    ];
    await suggestListingFromPhotos(keys);
    const images = mocks.generate.mock.calls[0][0] as { mimeType: string }[];
    expect(images).toHaveLength(LISTING_LIMITS.photosMax);
    expect(images[1].mimeType).toBe("image/jpeg");
    expect(mocks.getObject).toHaveBeenCalledTimes(LISTING_LIMITS.photosMax);
  });

  it("falls back to the full photo when the thumbnail is missing", async () => {
    mocks.getObject.mockImplementation(async (key: string) => (key === thumb ? null : { bytes: new Uint8Array([9]), contentType: "image/webp" }));
    const res = await suggestListingFromPhotos([photo]);
    expect(res.ok).toBe(true);
    expect(mocks.getObject).toHaveBeenNthCalledWith(1, thumb);
    expect(mocks.getObject).toHaveBeenNthCalledWith(2, photo);
  });

  it("refuses logged-out, suspended and non-selling accounts without calling the model", async () => {
    mocks.session.current = null;
    expect(await suggestListingFromPhotos([photo])).toEqual({ ok: false, error: "Please log in again." });
    mocks.session.current = { user: { id: "user-1", status: "suspended" } };
    expect((await suggestListingFromPhotos([photo])).ok).toBe(false);
    mocks.session.current = { user: { id: "user-1", status: "active" } };
    mocks.canSell.current = false;
    expect(await suggestListingFromPhotos([photo])).toEqual({ ok: false, error: LINK_KAKAO_COPY.requiredToSell });
    expect(mocks.generate).not.toHaveBeenCalled();
    expect(mocks.rateLimit).not.toHaveBeenCalled();
  });

  it("refuses when auto-fill is off and when photos are missing or not the seller's", async () => {
    mocks.aiEnabled.current = false;
    expect(await suggestListingFromPhotos([photo])).toEqual({ ok: false, error: LISTING_AI_COPY.unavailable });
    mocks.aiEnabled.current = true;

    for (const bad of [[], ["listings/someone-else/photo.webp"], ["../listings/user-1/photo.webp"], null as unknown as string[]]) {
      expect(await suggestListingFromPhotos(bad)).toEqual({ ok: false, error: LISTING_AI_COPY.badPhotos });
    }
    expect(mocks.rateLimit).not.toHaveBeenCalled();
    expect(mocks.generate).not.toHaveBeenCalled();
  });

  it("stops at the rate limit", async () => {
    mocks.rateLimit.mockResolvedValue({ ok: false, error: "Too many AI requests." });
    expect(await suggestListingFromPhotos([photo])).toEqual({ ok: false, error: "Too many AI requests." });
    expect(mocks.getObject).not.toHaveBeenCalled();
    expect(mocks.generate).not.toHaveBeenCalled();
  });

  it("reports unreadable photos and provider failures without throwing", async () => {
    mocks.getObject.mockResolvedValue(null);
    expect(await suggestListingFromPhotos([photo])).toEqual({ ok: false, error: LISTING_AI_COPY.noImages });
    expect(mocks.generate).not.toHaveBeenCalled();

    mocks.getObject.mockResolvedValue({ bytes: new Uint8Array([1]), contentType: "image/webp" });
    mocks.generate.mockResolvedValue(null);
    expect(await suggestListingFromPhotos([photo])).toEqual({ ok: false, error: LISTING_AI_COPY.providerFailed });
  });
});
