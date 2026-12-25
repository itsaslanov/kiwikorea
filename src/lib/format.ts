// Prices are stored as integer KRW. 45000 → "₩45,000"
export function formatPrice(krw: number) {
  return `₩${krw.toLocaleString("en-US")}`;
}

// Listing price: 0 means the seller gives it away.
export function formatListingPrice(krw: number) {
  return krw === 0 ? "Free" : formatPrice(krw);
}

// Small counts on cards (views, chats): exact up to 999, then "1.2K", "15K", "1.1M" so a narrow card never wraps.
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
export function formatCount(n: number) {
  return n < 1000 ? String(n) : compact.format(n);
}

// Short relative time for cards: "now", "5m", "2h", "3d", "4w", then a date.
export function formatTimeAgo(date: Date, now: Date = new Date()) {
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  if (days < 28) return `${Math.floor(days / 7)}w`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
