// What warned / suspended users see (Figma M21 / M22 / M23, D19–D21).
// Banner links ("Appeal this decision" once siteConfig.legal.contactEmail is set, "Community rules"): AccountStatusBanner.
// The admin's internal note is never shown to the user, so these texts are general.

// Reasons an admin picks for a warning / suspension / ban (A2, A5). The user sees the label + explanation in their
// banner; the admin's internal note is never shown. Stored as the slug (User.moderationReason, AdminAction.reason).
export const MODERATION_REASONS = [
  { slug: "scam", label: "Scam or payment outside the app", explain: "Asking for payment outside the app, or posting fake items, isn't allowed." },
  { slug: "harassment", label: "Harassment", explain: "Rude, hateful or harassing messages aren't allowed." },
  { slug: "no_show", label: "Missed meet-ups", explain: "Not showing up to agreed meet-ups, again and again, wastes other people's time." },
  { slug: "prohibited", label: "Prohibited item", explain: "Some items can't be sold here. The Community rules list them." },
  { slug: "misleading", label: "Misleading listing", explain: "Listings must show the real item, in the right category, described honestly." },
  { slug: "business", label: "Business selling", explain: "This is for personal secondhand sales, not businesses or ads." },
  { slug: "spam", label: "Spam", explain: "Posting the same listing or message again and again isn't allowed." },
  { slug: "reviews", label: "Review abuse", explain: "Reviews must be honest and come from real deals. Trading or faking reviews isn't allowed." },
  { slug: "repeat", label: "Repeated rule breaking", explain: "The Community rules were broken again after an earlier warning." },
] as const;

export type ModerationReason = (typeof MODERATION_REASONS)[number]["slug"];

export function isModerationReason(value: unknown): value is ModerationReason {
  return MODERATION_REASONS.some((r) => r.slug === value);
}

export function moderationReason(slug: string | null | undefined) {
  return MODERATION_REASONS.find((r) => r.slug === slug) ?? null;
}

export const MODERATION_COPY = {
  warnedTitle: "You received a warning",
  warnedReason: "People reported your account and an admin agreed. Please follow the community rules, or your account may be suspended.",
  suspendedTitle: (days: number | null) => (days === null ? "Your account is suspended" : `Your account is suspended for ${days} ${days === 1 ? "day" : "days"}`),
  suspendedUntil: (date: string) => `Suspended until ${date}, after reports from other people.`,
  bannedReason: "Your account was suspended after reports from other people.",
  canDo: "You can still browse and save listings",
  cantDo: "You can't chat, make offers or post listings",
  cantChatTitle: "You can't chat right now",
  cantChatBody: (until: string | null) =>
    until ? `Your account is suspended until ${until}. You can still browse and save listings.` : "Your account is suspended. You can still browse and save listings.",
  gotIt: "Got it",
  reasonLabel: "Reason:",
} as const;

/** Shown right away (no reload) when an admin changes the account's status; the details stay in Settings. */
export const LIVE_MODERATION_COPY = {
  warned: { title: MODERATION_COPY.warnedTitle, reason: "An admin reviewed reports about your account. Please follow the community rules." },
  suspended: { title: "Your account was suspended", reason: "You can still browse and save listings, but you can't chat, make offers or post." },
  active: { title: "Your account is active again", reason: "You can chat, make offers and post listings again." },
  details: "See details",
  dismiss: "Dismiss",
} as const;
