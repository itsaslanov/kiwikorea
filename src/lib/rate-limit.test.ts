import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { RATE_LIMITS, RATE_LIMIT_COPY } from "@/constants/rate-limits";

// The limiter's SQL runs against a real (in-process) Postgres: PGlite, with the RateLimit table from the migrations.
const db = vi.hoisted(() => ({ current: null as PGlite | null }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    $queryRawUnsafe: async (sql: string, ...params: unknown[]) => (await db.current!.query(sql, params)).rows,
  },
}));

const { rateLimit, rateLimitKey } = await import("./rate-limit");

const T0 = 1_800_000_000_000;
const alice = { userId: "user-alice" };
const chat = RATE_LIMITS.chatMessage;

async function counter(key: string) {
  const { rows } = await db.current!.query<{ count: number; lastRequest: string | number | bigint }>(
    `SELECT "count", "lastRequest" FROM "RateLimit" WHERE "key" = $1`,
    [key],
  );
  return rows[0] ? { count: rows[0].count, windowStart: Number(rows[0].lastRequest) } : null;
}

async function hitTimes(n: number, at = T0) {
  const results = [];
  for (let i = 0; i < n; i++) results.push(await rateLimit("chatMessage", alice, at));
  return results;
}

beforeAll(async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  db.current = new PGlite();
  await db.current.exec(`
    CREATE TABLE "RateLimit" (
      "id" TEXT NOT NULL,
      "key" TEXT NOT NULL,
      "count" INTEGER NOT NULL,
      "lastRequest" BIGINT NOT NULL,
      CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("id")
    );
    CREATE UNIQUE INDEX "RateLimit_key_key" ON "RateLimit"("key");
  `);
}, 60_000); // a cold start compiles PGlite's WASM, which can take over the default 10 s

afterAll(async () => {
  await db.current?.close();
});

beforeEach(async () => {
  await db.current!.exec(`DELETE FROM "RateLimit"`);
});

describe("rateLimit", () => {
  it("allows up to the limit, then refuses with a friendly message", async () => {
    const results = await hitTimes(chat.max);
    expect(results.every((r) => r.ok)).toBe(true);

    const over = await rateLimit("chatMessage", alice, T0);
    expect(over.ok).toBe(false);
    if (over.ok) return;
    expect(over.retryAfterSeconds).toBe(chat.windowSeconds);
    expect(over.error).toBe(RATE_LIMIT_COPY.tooMany("chatMessage", chat.windowSeconds));
  });

  it("counts retry time from the start of the window", async () => {
    await hitTimes(chat.max, T0);
    const over = await rateLimit("chatMessage", alice, T0 + 20_000);
    expect(over).toMatchObject({ ok: false, retryAfterSeconds: chat.windowSeconds - 20 });
  });

  it("starts a new window once the old one is over", async () => {
    await hitTimes(chat.max + 3, T0);
    expect((await rateLimit("chatMessage", alice, T0 + chat.windowSeconds * 1000 - 1)).ok).toBe(false);

    const later = T0 + chat.windowSeconds * 1000;
    expect((await rateLimit("chatMessage", alice, later)).ok).toBe(true);
    expect(await counter(rateLimitKey("chatMessage", alice))).toEqual({ count: 1, windowStart: later });
  });

  it("counts every concurrent hit exactly once and lets only `max` through", async () => {
    const total = chat.max * 3;
    const results = await Promise.all(Array.from({ length: total }, () => rateLimit("chatMessage", alice, T0)));
    expect(results.filter((r) => r.ok)).toHaveLength(chat.max);
    expect(await counter(rateLimitKey("chatMessage", alice))).toEqual({ count: total, windowStart: T0 });
  });

  it("keeps separate counters per user and per limit", async () => {
    await hitTimes(chat.max);
    expect((await rateLimit("chatMessage", { userId: "user-bob" }, T0)).ok).toBe(true);
    expect((await rateLimit("report", alice, T0)).ok).toBe(true);
    expect((await rateLimit("chatMessage", alice, T0)).ok).toBe(false);
  });

  it("leaves rows with other keys alone", async () => {
    await db.current!.query(`INSERT INTO "RateLimit" ("id", "key", "count", "lastRequest") VALUES ('x', 'email|abc', 2, 5)`);
    await hitTimes(3);
    expect(await counter("email|abc")).toEqual({ count: 2, windowStart: 5 });
  });
});

describe("rateLimitKey", () => {
  it("never stores an IP address", () => {
    const key = rateLimitKey("report", { ip: "203.0.113.7" });
    expect(key).toMatch(/^action\|report\|ip:[0-9a-f]{64}$/);
    expect(key).not.toContain("203.0.113.7");
  });
});

describe("RATE_LIMITS", () => {
  it("keeps every window within a day (the daily purge deletes older counters)", () => {
    for (const { max, windowSeconds } of Object.values(RATE_LIMITS)) {
      expect(max).toBeGreaterThan(0);
      expect(windowSeconds).toBeLessThanOrEqual(24 * 60 * 60);
    }
  });
});

describe("RATE_LIMIT_COPY.tooMany", () => {
  it("rounds the wait up to a readable unit", () => {
    expect(RATE_LIMIT_COPY.tooMany("chatMessage", 1)).toMatch(/in a second\.$/);
    expect(RATE_LIMIT_COPY.tooMany("chatMessage", 40)).toMatch(/in 40 seconds\.$/);
    expect(RATE_LIMIT_COPY.tooMany("report", 61)).toMatch(/in 2 minutes\.$/);
    expect(RATE_LIMIT_COPY.tooMany("review", 3 * 3600 - 5)).toMatch(/in 3 hours\.$/);
  });
});
