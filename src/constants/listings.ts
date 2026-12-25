// Listing form limits (enforced on the server; the form shows them too).
export const LISTING_LIMITS = {
  titleMax: 60,
  descriptionMax: 2000,
  /** ₩100,000,000. Anything above is almost certainly a typo. */
  priceMax: 100_000_000,
  meetSpotMax: 80,
  photosMax: 5,
  /** Browser-side compression targets (WebP ~1600px + ~400px thumbnail). */
  photoMaxPx: 1600,
  thumbMaxPx: 400,
  /** Upload size caps checked before presigning (also set as the bucket file size limit). */
  photoMaxBytes: 2 * 1024 * 1024,
  thumbMaxBytes: 300 * 1024,
} as const;

export const LISTING_COPY = {
  newTitle: "New listing",
  newIntro: "Meet in person only. Buyers chat with you before meeting.",
  photos: "Photos",
  photosHint: "Up to 5 · first is the cover",
  addPhotos: "Add photos",
  photoUploading: "Uploading…",
  photoFailed: "Upload failed",
  photoUnreadable: "Couldn't read this photo. Try a JPG or PNG.",
  removePhoto: "Remove photo",
  /** Alt text: a gallery photo ("Desk chair, photo 2 of 5"; just the title when there is one photo). */
  photoAlt: (title: string, n: number, total: number) => (total > 1 ? `${title}, photo ${n} of ${total}` : title),
  /** Alt text: a photo preview in the sell / edit form. */
  photoPreviewAlt: (n: number) => `Photo ${n}`,
  /** <title> when the listing is missing, hidden or blocked (the page itself 404s). */
  notFoundTitle: "Listing not found",
  /** Meta / og description: "₩25,000 · Good · Mapo-gu, Seoul. Solid oak desk…" (cut to ~160 characters). */
  metaDescription: (price: string, condition: string, area: string, text: string) => {
    const head = `${price} · ${condition} · ${area}. `;
    const body = text.replace(/\s+/g, " ").trim();
    const room = 160 - head.length;
    return head + (body.length > room ? `${body.slice(0, room - 1).trimEnd()}…` : body);
  },
  cover: "Cover",
  title: "Title",
  titlePlaceholder: "Wooden desk chair, solid and comfy",
  category: "Category",
  categoryPlaceholder: "Choose a category",
  price: "Price",
  free: "Give it away for free",
  freeHint: "Shown as “Free” on your listing.",
  negotiable: "Accept price offers",
  negotiableHint: "Buyers see a “Make offer” link on your listing.",
  condition: "Condition",
  description: "Description",
  descriptionPlaceholder: "Size, how long you used it, any marks or faults…",
  area: "Area",
  city: "City or province",
  district: "District",
  meetSpot: "Meet-up spot",
  meetSpotHint: "In person only",
  meetSpotPlaceholder: "Search a station or neighborhood",
  privacy: "Buyers see the area, never your exact address.",
  /** A meet-up place picked from search sets the area (the server does the same on save). */
  areaFromPlace: (area: string) => `Area set to ${area} from the meet-up place.`,
  areaPlaceWins: (area: string) => `Your meet-up place is in ${area}, so the listing will show there.`,
  post: "Post listing",
  save: "Save changes",
  saving: "Saving…",
  editTitle: "Edit listing",
  cancel: "Cancel",
  posting: "Posting…",
  about: "About this item",
  showMore: "Show more",
  showLess: "Show less",
  makeOffer: "Make offer",
  chat: "Chat with seller",
  edit: "Edit listing",
  moreFrom: (name: string) => `More from ${name}`,
  viewAll: "View all",
  meetNear: (spot: string) => `Meet near ${spot}`,
  conditionLabel: "Condition",
  priceLabel: "Price",
  saves: (n: number) => (n === 1 ? "1 save" : `${n} saves`),
  /** Listing stats row (M2 / D2), next to saves. */
  chats: (n: number) => (n === 1 ? "1 chat" : `${n} chats`),
  views: (n: number) => (n === 1 ? "1 view" : `${n.toLocaleString("en-US")} views`),
} as const;

export const MY_LISTINGS_COPY = {
  pageTitle: "Me",
  noName: "No name yet",
  title: "My listings",
  sell: "Sell an item",
  sellLink: "+ Sell an item",
  tabs: { active: "Active", reserved: "Reserved", sold: "Sold" },
  empty: { active: "No active listings yet.", reserved: "Nothing reserved right now.", sold: "Nothing sold yet." },
  shortcuts: { saved: "Saved", reviews: "Reviews", settings: "Settings" },
  sold: (n: number) => `${n} sold`,
  more: "More actions",
  edit: "Edit",
  editListing: "Edit listing",
  markReserved: "Mark as reserved",
  markSold: "Mark as sold",
  markActive: "Mark as active",
  share: "Share",
  linkCopied: "Link copied",
  delete: "Delete listing",
  deleteConfirmTitle: "Delete this listing?",
  deleteConfirmText: "Buyers won't see it anymore. This can't be undone.",
  deleteConfirm: "Delete",
  cancel: "Cancel",
  actionsTitle: "Listing actions",
  /** A sold listing with a review is locked: the deal can't be undone or moved to another buyer. */
  reviewedLocked: "This sale has a review, so it can't be changed.",
  reviewedOtherBuyer: "This item already has reviews from a sale to someone else. You can only mark it sold to that buyer.",
  reviewedNote: "Reviewed · sale is final",
} as const;

export const SAVED_COPY = {
  title: "Saved",
  available: "Available",
  sold: "Sold",
  emptyTitle: "Nothing saved yet",
  // Figma text is cut off after "keep it here a…"; ending assumed.
  emptyText: "Tap the heart on any listing to keep it here and come back to it later.",
  emptySold: "None of your saved items have sold yet.",
  browse: "Browse listings",
} as const;

// Deal done (Figma M26 "Who bought it?" sheet, M27 chat banner).
export const DEAL_COPY = {
  whoBought: "Who bought it?",
  // Figma text is cut off after "review each other. T…"; ending assumed.
  pickBuyer: "Pick the buyer so you can review each other. They'll get a request to review you too.",
  outside: (app: string) => `Someone outside ${app}`,
  noReview: "No review will be requested",
  markSold: "Mark as sold",
  marking: "Marking…",
  noChats: "Nobody has messaged you about this listing yet.",
  sold: "Sold",
  dealDoneSeller: (buyer: string) => `Deal done · Sold to ${buyer}`,
  dealDoneBuyer: (seller: string) => `Deal done · Bought from ${seller}`,
  // Figma text is cut off after "helps others trade …"; ending assumed.
  howDidItGo: "How did it go? Your review helps others trade with confidence.",
  leaveReview: "Leave a review",
  reviewed: "Review sent",
} as const;

/** Full-screen photo viewer (tap a listing photo): pinch / double-tap / wheel zoom, swipe between photos. */
export const PHOTO_VIEWER = {
  maxScale: 4,
  doubleTapScale: 2.5,
  /** Buttons and +/- keys zoom by this factor. */
  step: 1.5,
} as const;

export const PHOTO_VIEWER_COPY = {
  label: "Photos",
  open: (n: number) => `View photo ${n} full screen`,
  close: "Close",
  prev: "Previous photo",
  next: "Next photo",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
} as const;
