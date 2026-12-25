import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// countListingView against a real (in-process) Postgres: the de-duplication counter and the raw UPDATE run as SQL.
const db = vi.hoisted(() => ({ current: null as PGlite | null }));
vi.mock("@/lib/prisma", () => {
  const q = () => db.current!;
  return {
    prisma: {
      $queryRawUnsafe: async (sql: string, ...params: unknown[]) => (await q().query(sql, params)).rows,
      // Tagged template → $1..$n parameters, like Prisma does.
      $executeRaw: async (strings: TemplateStringsArray, ...values: unknown[]) =>
        (await q().query(strings.reduce((sql, part, i) => sql + (i ? `$${i}` : "") + part, ""), values)).affectedRows,
      listing: {
        findFirst: async ({ where }: { where: { id: string } }) =>
          (await q().query<{ sellerId: string }>(`SELECT "sellerId" FROM "Listing" WHERE "id" = $1 AND "deletedAt" IS NULL AND "hiddenAt" IS NULL`, [where.id])).rows[0] ?? null,
      },
    },
  };
});

const { countListingView, isBotUserAgent, viewKey, VIEW_WINDOW_MS } = await import("./views");

const T0 = 1_800_000_000_000;
const UPDATED = "2026-12-01 10:00:00";

async function listing(id: string) {
  const { rows } = await db.current!.query<{ viewCount: number; updatedAt: string }>(`SELECT "viewCount", "updatedAt"::text AS "updatedAt" FROM "Listing" WHERE "id" = $1`, [id]);
  return rows[0];
}

beforeAll(async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  db.current = new PGlite();
  await db.current.exec(`
    CREATE TABLE "RateLimit" ("id" TEXT PRIMARY KEY, "key" TEXT NOT NULL UNIQUE, "count" INTEGER NOT NULL, "lastRequest" BIGINT NOT NULL);
    CREATE TABLE "Listing" (
      "id" TEXT PRIMARY KEY, "sellerId" TEXT NOT NULL, "viewCount" INTEGER NOT NULL DEFAULT 0 CHECK ("viewCount" >= 0),
      "updatedAt" TIMESTAMP NOT NULL, "deletedAt" TIMESTAMP, "hiddenAt" TIMESTAMP
    );
  `);
}, 60_000); // a cold start compiles PGlite's WASM

afterAll(async () => {
  await db.current?.close();
});

beforeEach(async () => {
  await db.current!.exec(`
    DELETE FROM "RateLimit"; DELETE FROM "Listing";
    INSERT INTO "Listing" ("id", "sellerId", "updatedAt") VALUES ('desk', 'seller', '${UPDATED}');
    INSERT INTO "Listing" ("id", "sellerId", "updatedAt", "deletedAt") VALUES ('gone', 'seller', '${UPDATED}', now());
    INSERT INTO "Listing" ("id", "sellerId", "updatedAt", "hiddenAt") VALUES ('hidden', 'seller', '${UPDATED}', now());
  `);
});

describe("countListingView", () => {
  it("counts a person once per day, however often they open it", async () => {
    expect(await countListingView("desk", { userId: "buyer" }, T0)).toBe("counted");
    expect(await countListingView("desk", { userId: "buyer" }, T0 + 1000)).toBe("seen-today");
    expect(await countListingView("desk", { userId: "buyer" }, T0 + VIEW_WINDOW_MS - 1)).toBe("seen-today");
    expect((await listing("desk")).viewCount).toBe(1);
  });

  it("counts them again the next day", async () => {
    await countListingView("desk", { userId: "buyer" }, T0);
    expect(await countListingView("desk", { userId: "buyer" }, T0 + VIEW_WINDOW_MS)).toBe("counted");
    expect((await listing("desk")).viewCount).toBe(2);
  });

  it("counts different people separately, visitors by IP", async () => {
    await countListingView("desk", { userId: "a" }, T0);
    await countListingView("desk", { userId: "b" }, T0);
    await countListingView("desk", { ip: "203.0.113.7" }, T0);
    await countListingView("desk", { ip: "203.0.113.7" }, T0 + 5);
    expect((await listing("desk")).viewCount).toBe(3);
  });

  it("never counts the seller's own views", async () => {
    expect(await countListingView("desk", { userId: "seller" }, T0)).toBe("own");
    expect((await listing("desk")).viewCount).toBe(0);
  });

  it("doesn't count deleted or hidden listings", async () => {
    expect(await countListingView("gone", { userId: "buyer" }, T0)).toBe("unavailable");
    expect(await countListingView("hidden", { userId: "buyer" }, T0)).toBe("unavailable");
    expect(await countListingView("nope", { userId: "buyer" }, T0)).toBe("unavailable");
  });

  it("leaves updatedAt alone (the edit form's 'changed elsewhere' check depends on it)", async () => {
    await countListingView("desk", { userId: "buyer" }, T0);
    expect(await listing("desk")).toEqual({ viewCount: 1, updatedAt: UPDATED });
  });

  it("counts concurrent first visits by different people exactly once each", async () => {
    await Promise.all(Array.from({ length: 20 }, (_, i) => countListingView("desk", { userId: `u${i % 5}` }, T0)));
    expect((await listing("desk")).viewCount).toBe(5);
  });
});

describe("viewKey", () => {
  it("is per listing and per viewer, and never stores an IP address", () => {
    expect(viewKey("desk", { userId: "u1" })).toBe("view|desk|user:u1");
    const key = viewKey("desk", { ip: "203.0.113.7" });
    expect(key).toMatch(/^view\|desk\|ip:[0-9a-f]{64}$/);
    expect(key).not.toContain("203.0.113.7");
  });
});

describe("isBotUserAgent", () => {
  it("skips crawlers, link previews and missing user agents", () => {
    for (const ua of ["Googlebot/2.1", "facebookexternalhit/1.1", "kakaotalk-scrap/1.0", "Mozilla/5.0 HeadlessChrome", "curl/8.0", "", null]) {
      expect(isBotUserAgent(ua)).toBe(true);
    }
  });

  it("counts real browsers", () => {
    expect(isBotUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1")).toBe(false);
    expect(isBotUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36")).toBe(false);
  });
});
