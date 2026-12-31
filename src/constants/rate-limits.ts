// Per-user limits on writes (src/lib/rate-limit.ts). Fixed windows: the first hit starts the window,
// at most `max` hits fit in it, the next hit after it ends starts a new one.
// Keep every window at 24 h or less: the daily purge deletes counters older than a day.

export const RATE_LIMITS = {
  /** Chat text messages. */
  chatMessage: { max: 30, windowSeconds: 60 },
  /** Edits of my own chat messages. */
  chatEdit: { max: 20, windowSeconds: 60 },
  /** Offers and counter-offers (from a listing or inside a chat). */
  offer: { max: 20, windowSeconds: 60 * 60 },
  /** New listings. */
  listingCreate: { max: 10, windowSeconds: 24 * 60 * 60 },
  /** Saved edits of listings. */
  listingEdit: { max: 30, windowSeconds: 60 * 60 },
  /** Upload requests (listing photos, up to 5 per request, and avatars). */
  photoUpload: { max: 10, windowSeconds: 60 * 60 },
  /** AI auto-fill of the sell form from photos. Gemini's free tier allows 500 requests per day in total, so keep each user to 10/day. */
  listingAi: { max: 10, windowSeconds: 24 * 60 * 60 },
  /** Reviews. */
  review: { max: 10, windowSeconds: 24 * 60 * 60 },
  /** Reports of listings, users and messages. */
  report: { max: 10, windowSeconds: 60 * 60 },
  /** Realtime tokens (connect, renewal every ~30 min, opening a chat). Generous: reconnects on flaky mobile data. */
  realtimeToken: { max: 120, windowSeconds: 60 * 60 },
} as const satisfies Record<string, { max: number; windowSeconds: number }>;

export type RateLimitName = keyof typeof RATE_LIMITS;

/** What the person was doing, for the error message. */
const ACTIONS: Record<RateLimitName, string> = {
  chatMessage: "You're sending messages very quickly.",
  chatEdit: "You're editing messages very quickly.",
  offer: "You've made a lot of offers in a short time.",
  listingCreate: "You've posted the most listings allowed for today.",
  listingEdit: "You've saved a lot of listing changes in a short time.",
  photoUpload: "You've uploaded a lot of photos in a short time.",
  listingAi: "You've used AI auto-fill a lot in a short time.",
  review: "You've left the most reviews allowed for today.",
  report: "You've sent a lot of reports in a short time.",
  realtimeToken: "Live updates are paused for a moment.",
};

function waitText(seconds: number) {
  if (seconds < 60) return seconds <= 1 ? "a second" : `${seconds} seconds`;
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return minutes === 1 ? "a minute" : `${minutes} minutes`;
  const hours = Math.ceil(minutes / 60);
  return hours === 1 ? "an hour" : `${hours} hours`;
}

export const RATE_LIMIT_COPY = {
  /** e.g. "You're sending messages very quickly. Please try again in 40 seconds." */
  tooMany: (name: RateLimitName, retryAfterSeconds: number) => `${ACTIONS[name]} Please try again in ${waitText(retryAfterSeconds)}.`,
};
