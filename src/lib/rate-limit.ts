import { createHash, randomUUID } from "node:crypto";
import { RATE_LIMITS, RATE_LIMIT_COPY, type RateLimitName } from "@/constants/rate-limits";
import { prisma } from "@/lib/prisma";

// Fixed-window limits on writes, stored in the RateLimit table (shared with Better Auth and the email-code limit;
// keys here start with "action|"). Server only.
//
// One hit = one SQL statement: insert the counter, or on conflict either restart the window (when it's over)
// or add one. Postgres runs the conflict update under a row lock, so concurrent hits can't lose a count or both
// take the last slot. `lastRequest` holds the window START (ms) for these keys.

export type RateLimitSubject = { userId: string } | { ip: string };
export type RateLimitResult = { ok: true } | { ok: false; retryAfterSeconds: number; error: string };

const HIT_SQL = `
INSERT INTO "RateLimit" ("id", "key", "count", "lastRequest")
VALUES ($1, $2, 1, $3::bigint)
ON CONFLICT ("key") DO UPDATE SET
  "count" = CASE WHEN "RateLimit"."lastRequest" <= $3::bigint - $4::bigint THEN 1 ELSE "RateLimit"."count" + 1 END,
  "lastRequest" = CASE WHEN "RateLimit"."lastRequest" <= $3::bigint - $4::bigint THEN $3::bigint ELSE "RateLimit"."lastRequest" END
RETURNING "count", "lastRequest"`;

/** Who a counter is for: "user:<id>", or "ip:<sha256>" so the table never holds an address. */
export function subjectKey(subject: RateLimitSubject) {
  return "userId" in subject ? `user:${subject.userId}` : `ip:${createHash("sha256").update(subject.ip).digest("hex")}`;
}

/** Counter key for a named limit. */
export function rateLimitKey(name: RateLimitName, subject: RateLimitSubject) {
  return `action|${name}|${subjectKey(subject)}`;
}

/**
 * One atomic hit on a fixed-window counter: returns how many hits this window has had (this one included) and when
 * the window started. count === 1 means "first time in this window" (used to count a listing view once a day).
 * Windows must stay ≤ 24 h: the daily purge deletes counters older than a day.
 */
export async function hitCounter(key: string, windowMs: number, now = Date.now()) {
  const rows = await prisma.$queryRawUnsafe<{ count: number | bigint; lastRequest: number | bigint | string }[]>(
    HIT_SQL,
    randomUUID(),
    key,
    String(now),
    String(windowMs),
  );
  return { count: Number(rows[0].count), windowStart: Number(rows[0].lastRequest) };
}

/** Counts one hit of `name` for this user (or IP). Returns ok: false with a friendly message when over the limit. */
export async function rateLimit(name: RateLimitName, subject: RateLimitSubject, now = Date.now()): Promise<RateLimitResult> {
  const { max, windowSeconds } = RATE_LIMITS[name];
  const windowMs = windowSeconds * 1000;
  const { count, windowStart } = await hitCounter(rateLimitKey(name, subject), windowMs, now);
  if (count <= max) return { ok: true };
  const retryAfterSeconds = Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000));
  return { ok: false, retryAfterSeconds, error: RATE_LIMIT_COPY.tooMany(name, retryAfterSeconds) };
}
