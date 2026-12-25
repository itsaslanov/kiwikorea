// Fixed UI texts (English only for v1).

export const HOME_COPY = {
  mobileHeadline: "What are you looking for today?",
  mobileSearchPlaceholder: "Bikes, desks, phones…",
  desktopSearchPlaceholder: "Search bikes, desks, phones…",
  eyebrow: "Second-hand across Korea",
  headline: "Good things, second time around",
  // Figma text is cut off after "in yo…"; ending assumed. Confirm the full sentence.
  intro: "Buy and sell with people all over Korea, in your own language.",
  allLocations: "All of Korea",
  allCategoriesChip: "All",
  allCategoriesSidebar: "All items",
  sectionTitle: "Recently added",
  seeAll: "See all",
  loadMore: "Load more items",
  loadMoreHint: "New listings are added every few minutes",
  loading: "Loading…",
  loadFailed: "Couldn't load more listings. Try again.",
  empty: "No items match these filters yet.",
} as const;

/** "Shop by budget" on the home page (BudgetBar). */
export const BUDGET_COPY = {
  title: "Shop by budget",
  hint: "Pick an amount and see what you can get",
  free: "Free",
  custom: "Other amount",
  customLabel: "Your budget in won",
  customPlaceholder: "e.g. 75000",
  show: "Show items",
  cancel: "Cancel",
  invalid: "Enter an amount in won, like 75000.",
  /** Phone sheet for "Other amount". */
  sheetTitle: "Your budget",
  sheetHint: "Show items at or under this amount, most for your money first.",
  quickAdd: (amount: string) => `+${amount}`,
  quickAddLabel: "Add to the amount",
  /** Results heading + active chip while a budget is set. */
  upTo: (amount: string) => `Up to ${amount}`,
  freeTitle: "Free items",
  clear: "Clear budget",
  /** Empty results for a budget. */
  empty: (amount: string) => `Nothing up to ${amount} right now. Try a higher budget or another area.`,
  emptyFree: "No free items right now. Check back soon, new ones are added every day.",
} as const;

export const FILTER_COPY = {
  location: "Location",
  category: "Category",
  price: "Price",
  priceMin: "Min ₩",
  priceMax: "Max ₩",
  condition: "Condition",
} as const;

export const SEARCH_COPY = {
  title: "Search",
  placeholder: "Search bikes, desks, phones…",
  clear: "Clear search",
  filters: "Filters",
  sortBy: "Sort by",
  area: "Area",
  reset: "Reset",
  showResults: "Show results",
  resultsFor: (q: string) => `Results for “${q}”`,
  allListings: "All listings",
  newest: "Newest listings",
  noResultsFor: (q: string) => `No results for “${q}”`,
  nothingMatches: "Nothing matches your search",
  // Figma text is cut off after "or remove…"; ending assumed.
  tryAgain: "Try fewer words, check the spelling, or remove a filter.",
  clearFilters: "Clear filters",
  goodOrBetter: "Good or better",
} as const;

/** Screen-reader text for loading placeholders (skeletons). */
export const LOADING_COPY = { label: "Loading…" } as const;

/** "Test mode" strip (siteConfig.testMode). `{name}` = siteConfig.name. */
export const TEST_MODE_COPY = {
  label: "Test mode",
  short: "Things may change or reset.",
  long: "We're still testing {name}. Listings, chats and accounts may change or be reset at any time.",
} as const;

/** Cookie notice (first visit). Only essential cookies are used, so it informs, it doesn't ask (see privacy.ts §11). */
export const COOKIE_NOTICE_COPY = {
  title: "We use cookies",
  body: "Only the essential ones that keep you signed in and secure. No ads, no tracking.",
  learnMore: "Learn more",
  accept: "Got it",
} as const;
/** localStorage key: set once the notice is dismissed. Bump the version to show it again after a change. */
export const COOKIE_NOTICE_STORAGE_KEY = "cookie-notice-v1";

/** Theme: Settings → Preferences → Appearance (segmented control) + the desktop nav toggle. */
export const THEME_OPTIONS = [
  { value: "system", label: "System", icon: "monitor" },
  { value: "light", label: "Light", icon: "sun" },
  { value: "dark", label: "Dark", icon: "moon" },
] as const;

export type ThemeValue = (typeof THEME_OPTIONS)[number]["value"];

export const THEME_COPY = {
  appearance: "Appearance",
  toDark: "Switch to dark mode",
  toLight: "Switch to light mode",
} as const;
