// Brand is not decided yet. Never hardcode the name: import siteConfig instead.
export const siteConfig = {
  name: "Kiwi",
  description: "Buy and sell secondhand items with foreigners living in Korea.",
  copyrightYear: 2026,
  /** Used by /terms, /privacy, /rules. Texts reviewed against Korean law (PIPA, E-Commerce Act, Terms Act) on 2 Dec 2026. */
  legal: {
    /** The operator ("we") and privacy officer. An individual for now; a business name later. */
    operator: "Azizbek Aslanov",
    /** Public contact for privacy requests, appeals and support. Empty = not set yet (pages say so). */
    contactEmail: "its.aslanov@gmail.com",
    minimumAge: 14,
    lastUpdated: "2 December 2026",
    /** true shows a "draft" notice on the legal pages (use while texts are being rewritten). */
    draft: false,
  },
} as const;
