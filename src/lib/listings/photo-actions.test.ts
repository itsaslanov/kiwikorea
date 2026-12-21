import { beforeEach, describe, expect, it, vi } from "vitest";
import { LINK_KAKAO_COPY } from "@/constants/auth";
import { LISTING_LIMITS } from "@/constants/listings";

// requestPhotoUploads: who may get upload URLs, and which files. Session, Kakao check and signing are mocked.

const mocks = vi.hoisted(() => ({
  session: { current: null as null | { user: { id: string; status: string } } },
  canSell: { current: true },
  presignUpload: vi.fn(async (key: string) => `https://storage.test/${key}`),
}));

vi.mock("@/lib/session", () => ({ getSession: async () => mocks.session.current }));
vi.mock("@/lib/account/kakao", () => ({ canSell: async () => mocks.canSell.current }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ ok: true }) }));
vi.mock("@/lib/storage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/storage")>()),
  presignUpload: mocks.presignUpload,
}));

const { requestPhotoUploads } = await import("./photo-actions");

const photo = { contentType: "image/webp", size: 500_000, thumbSize: 40_000 };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.current = { user: { id: "user-1", status: "active" } };
  mocks.canSell.current = true;
});

describe("requestPhotoUploads", () => {
  it("gives URLs under the user's own folder to someone who may sell", async () => {
    const res = await requestPhotoUploads([photo]);
    expect(res.uploads).toHaveLength(1);
    expect(res.uploads?.[0].key).toMatch(/^listings\/user-1\/[0-9a-f-]{36}\.webp$/);
    expect(mocks.presignUpload).toHaveBeenCalledTimes(2); // photo + thumbnail
  });

  it("refuses accounts that can't post listings (no linked Kakao)", async () => {
    mocks.canSell.current = false;
    expect(await requestPhotoUploads([photo])).toEqual({ error: LINK_KAKAO_COPY.requiredToSell });
    expect(mocks.presignUpload).not.toHaveBeenCalled();
  });

  it("refuses logged-out and suspended users", async () => {
    mocks.session.current = null;
    expect((await requestPhotoUploads([photo])).uploads).toBeUndefined();
    mocks.session.current = { user: { id: "user-1", status: "suspended" } };
    expect((await requestPhotoUploads([photo])).uploads).toBeUndefined();
    expect(mocks.presignUpload).not.toHaveBeenCalled();
  });

  it("refuses wrong types, oversized files and malformed entries without throwing", async () => {
    const bad: unknown[] = [
      { ...photo, contentType: "image/png" },
      { ...photo, contentType: "image/svg+xml" },
      { ...photo, size: LISTING_LIMITS.photoMaxBytes + 1 },
      { ...photo, thumbSize: LISTING_LIMITS.thumbMaxBytes + 1 },
      { ...photo, size: 0 },
      { ...photo, size: 1.5 },
      null,
      "image/webp",
    ];
    for (const entry of bad) {
      const res = await requestPhotoUploads([entry as typeof photo]);
      expect(res.uploads).toBeUndefined();
      expect(res.error).toBeTruthy();
    }
    expect(await requestPhotoUploads(Array.from({ length: LISTING_LIMITS.photosMax + 1 }, () => photo))).toHaveProperty("error");
    expect(mocks.presignUpload).not.toHaveBeenCalled();
  });
});
