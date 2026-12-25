// Admin area (Figma 04 Admin, A1–A7).

export const MODERATION = {
  /** Open reports from this many DIFFERENT people hide a listing until an admin reviews it (A1 "Hidden after 3+ reports"). */
  autoHideReporters: 3,
  suspendDays: 7,
  /** A6 "Possible review swap": two accounts that gave each other 5 stars on this many different deals. */
  swapMinDeals: 2,
  /** A1 "Needs attention": users with at least this many open reports. */
  attentionReports: 3,
} as const;

/** A6 "Abusive words" flag: a review whose text contains one of these (whole word, any case). Edit freely. */
export const REVIEW_FLAG_WORDS = ["idiot", "stupid", "moron", "scammer", "liar", "fuck", "fucking", "shit", "bitch", "asshole"] as const;

/**
 * Admin navigation: desktop sidebar (all), mobile bottom tab bar (`tab: true`), the rest under "More" on mobile.
 * Icons are names from src/components/ui/Icon.tsx.
 */
export const ADMIN_NAV = [
  { href: "/admin", label: "Dashboard", icon: "home", tab: true },
  { href: "/admin/reports", label: "Reports", icon: "flag", tab: true },
  { href: "/admin/listings", label: "Listings", icon: "tag", tab: true },
  { href: "/admin/users", label: "Users", icon: "user", tab: true },
  { href: "/admin/reviews", label: "Reviews", icon: "star", tab: false },
  { href: "/admin/audit-log", label: "Audit log", icon: "clock", tab: false },
] as const;

/** The current admin section: "/admin" only on the dashboard itself, others by prefix. */
export function isAdminNavActive(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Audit log labels + badge tone (A7 "Action" column). */
export const ACTION_LABELS = {
  dismiss_report: { label: "Dismissed report", tone: "neutral", verb: "dismissed reports on" },
  resolve_report: { label: "Resolved report", tone: "success", verb: "resolved reports on" },
  hide_listing: { label: "Hid listing", tone: "danger", verb: "hid" },
  unhide_listing: { label: "Unhid listing", tone: "success", verb: "unhid" },
  warn_user: { label: "Warned user", tone: "warning", verb: "warned" },
  suspend_user: { label: "Suspended 7 days", tone: "danger", verb: "suspended for 7 days:" },
  ban_user: { label: "Banned user", tone: "danger", verb: "banned" },
  lift_suspension: { label: "Lifted suspension", tone: "success", verb: "lifted the suspension of" },
  clear_warning: { label: "Cleared warning", tone: "success", verb: "cleared the warning of" },
  hide_review: { label: "Hid review", tone: "warning", verb: "hid the review" },
  unhide_review: { label: "Unhid review", tone: "success", verb: "unhid the review" },
} as const;

export const ADMIN_COPY = {
  admin: "Admin",
  roleAdmin: "Admin",
  /** Mobile navigation. */
  nav: { label: "Admin", more: "More", moreTitle: "More", backToSite: "Back to site" },
  /** Mobile master–detail (Reports): back from a report to the queue. */
  backToQueue: "All reports",
  reportsTitle: "Reports",
  reportsIntro: "Sorted by number of reports, then oldest first",
  filters: { all: "All", listing: "Listings", user: "Users", hidden: "Auto-hidden" },
  typeListing: "Listing",
  typeUser: "User",
  autoHidden: "Auto-hidden",
  hidden: "Hidden",
  reportsCount: (n: number) => (n === 1 ? "1 report" : `${n} reports`),
  noReports: "No open reports. Nice.",
  pickReport: "Select a report to review it.",
  whyReported: "Why people reported it",
  reporterNotes: "Reporter notes",
  noNotes: "No notes.",
  reportedMessages: "Reported messages",
  // Shown only to admins: the text as first sent (Message.originalBody), then what the chat shows now.
  messageDeleted: "Deleted by the sender",
  messageEditedTo: (text: string) => `Edited to: “${text}”`,
  internalNote: "Internal note",
  internalHint: "Only admins can see this. Why are you taking this action?",
  reasonPick: "Reason (shown to the user)",
  reasonNone: "No reason picked: the user sees the general text.",
  dismiss: "Dismiss",
  warn: "Warn user",
  warnSeller: "Warn seller",
  suspend: "Suspend 7 days",
  ban: "Ban user",
  lift: "Lift suspension",
  clearWarning: "Clear warning",
  liftBan: "Lift ban",
  keepHidden: "Keep hidden",
  hideListing: "Hide listing",
  unhideListing: "Unhide listing",
  openListing: "Open listing",
  openUser: "Open user",
  seller: (name: string) => `Seller: ${name}`,
  usersTitle: "Users",
  accounts: (n: number) => `${n.toLocaleString("en-US")} accounts`,
  search: "Search name or email…",
  cols: { user: "User", area: "Area", verified: "Verified", listings: "Listings", reports: "Reports", status: "Status", joined: "Joined" },
  status: { active: "Active", warned: "Warned", suspended: "Suspended", banned: "Banned", deleted: "Deleted" },
  noUsers: "No users found.",
  noName: "(no name yet)",
  notVerified: "Not verified",
  provider: (id: string | undefined) => (id === "kakao" ? "Kakao" : id === "google" ? "Google" : "Email"),
  listingCounts: (active: number, sold: number) => `${active} active · ${sold} sold`,
  reportStatus: { open: "Open", resolved: "Resolved", dismissed: "Dismissed" },
  listingStatus: { active: "Active", reserved: "Reserved", sold: "Sold" },
  noNote: "No note",
  daysLeft: (d: number) => `Suspended · ${d} d left`,
  tabs: { reports: "Reports", listings: "Listings", actions: "Admin actions" },
  reportedBy: (name: string) => `Reported by ${name}`,
  email: "Email",
  area: "Area",
  joined: "Joined",
  listings: "Listings",
  rating: "Rating",
  noRating: "No reviews",
  auditTitle: "Audit log",
  auditIntro: "Every admin action, who did it and why",
  auditCols: { time: "Time", admin: "Admin", action: "Action", target: "Target", note: "Note" },
  noActions: "Nothing here yet.",
  confirmBan: "Ban this user? They can't post or chat until the ban is lifted.",
  done: "Done",
  // A3 Listings
  listingsTitle: "Listings",
  listingsIntro: "All listings across Korea",
  listingCols: { item: "Item", seller: "Seller", category: "Category", condition: "Condition", price: "Price", status: "Status", reports: "Reports", posted: "Posted" },
  listingFilters: {
    status: { label: "Status", options: { all: "All", active: "Available", reserved: "Reserved", sold: "Sold", hidden: "Hidden", deleted: "Deleted" } },
    category: { label: "Category", all: "All" },
    condition: { label: "Condition", all: "All" },
    posted: { label: "Posted", options: { any: "Any time", "1d": "Last 24 hours", "7d": "Last 7 days", "30d": "Last 30 days" } },
  },
  listingRowStatus: { active: "Available", reserved: "Reserved", sold: "Sold", hidden: "Hidden", deleted: "Deleted" },
  noListings: "No listings match these filters.",
  hide: "Hide",
  unhide: "Unhide",
  // A6 Reviews
  reviewsTitle: "Reviews",
  reviewsIntro: "Hide abusive or fake reviews",
  reviewFilters: { all: "All", flagged: "Flagged", hidden: "Hidden" },
  reviewCols: { review: "Review", rating: "Rating", text: "Text", flag: "Flag" },
  flagSwap: "Possible review swap",
  flagAbusive: "Abusive words",
  noReviews: "No reviews here.",
  noText: "(no text)",
  // A1 Dashboard
  greeting: (hour: number, name: string) => `${hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening"}, ${name}`,
  dashIntro: (date: string) => `${date} · here's what needs you today`,
  kpiOpenReports: "Open reports",
  kpiAutoHidden: (n: number) => (n === 0 ? "No listings auto-hidden" : `${n} listing${n === 1 ? "" : "s"} auto-hidden, waiting for review`),
  reviewNow: "Review now",
  kpis: { users: "New users today", listings: "New listings today", chats: "Active chats today", deals: "Deals completed today" },
  vsLastWeek: (pct: number | null) => (pct === null ? "No data last week" : `${pct > 0 ? "+" : pct < 0 ? "−" : ""}${Math.abs(pct)}% vs last week`),
  chartTitle: "New listings · last 30 days",
  chartChip: "30 days",
  chartToday: "Today",
  chartCaption: "New listings per day",
  attentionTitle: "Needs attention",
  attentionHidden: (n: number) => `${n} listing${n === 1 ? "" : "s"} auto-hidden`,
  attentionHiddenSub: "Hidden after 3+ reports",
  attentionUsers: (n: number) => `${n} user${n === 1 ? "" : "s"} with 3+ reports`,
  attentionSwaps: (n: number) => `${n} possible review swap${n === 1 ? "" : "s"}`,
  attentionSwapsSub: "Two accounts reviewing each other",
  allClear: "Nothing needs you right now.",
  recentTitle: "Recent admin actions",
  errors: {
    notAdmin: "Admins only. If you are one, reload the page and confirm it's you with a new code.",
    notFound: "This no longer exists.",
    self: "You can't take this action on your own account.",
    generic: "Something went wrong. Try again.",
  },
} as const;
