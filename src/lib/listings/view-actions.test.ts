import { beforeEach, describe, expect, it, vi } from "vitest";

// recordListingView: who counts as the viewer, what's skipped, and that it never throws into the page.
const mocks = vi.hoisted(() => ({
  headers: { current: new Headers() },
  session: { current: null as null | { user: { id: string } } },
  countListingView: vi.fn(async () => "counted"),
}));

vi.mock("next/headers", () => ({ headers: async () => mocks.headers.current }));
vi.mock("@/lib/session", () => ({ getSession: async () => mocks.session.current }));
vi.mock("./views", async (importOriginal) => ({ ...(await importOriginal<typeof import("./views")>()), countListingView: mocks.countListingView }));

const { recordListingView } = await import("./view-actions");

const BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.current = null;
  mocks.headers.current = new Headers({ "user-agent": BROWSER, "x-vercel-forwarded-for": "203.0.113.7" });
});

describe("recordListingView", () => {
  it("counts a logged-in person by user id", async () => {
    mocks.session.current = { user: { id: "u1" } };
    await recordListingView("desk");
    expect(mocks.countListingView).toHaveBeenCalledWith("desk", { userId: "u1" });
  });

  it("counts a visitor by the IP Vercel reports (first address only)", async () => {
    mocks.headers.current = new Headers({ "user-agent": BROWSER, "x-forwarded-for": "198.51.100.1, 10.0.0.1" });
    await recordListingView("desk");
    expect(mocks.countListingView).toHaveBeenCalledWith("desk", { ip: "198.51.100.1" });
  });

  it("prefers x-vercel-forwarded-for over x-forwarded-for", async () => {
    mocks.headers.current = new Headers({ "user-agent": BROWSER, "x-vercel-forwarded-for": "203.0.113.7", "x-forwarded-for": "1.2.3.4" });
    await recordListingView("desk");
    expect(mocks.countListingView).toHaveBeenCalledWith("desk", { ip: "203.0.113.7" });
  });

  it("skips bots, malformed ids and visitors with no IP", async () => {
    mocks.headers.current = new Headers({ "user-agent": "Googlebot/2.1", "x-real-ip": "203.0.113.7" });
    await recordListingView("desk");
    mocks.headers.current = new Headers({ "user-agent": BROWSER });
    await recordListingView("desk");
    mocks.headers.current = new Headers({ "user-agent": BROWSER, "x-real-ip": "203.0.113.7" });
    for (const bad of [42, null, "", "a".repeat(65), "../etc", "desk;drop"]) await recordListingView(bad);
    expect(mocks.countListingView).not.toHaveBeenCalled();
  });

  it("never throws into the page", async () => {
    mocks.countListingView.mockRejectedValueOnce(new Error("db down"));
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(recordListingView("desk")).resolves.toBeUndefined();
    errors.mockRestore();
  });
});
