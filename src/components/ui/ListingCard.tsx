import Image from "next/image";
import Link from "next/link";
import type { ConditionLevel } from "@/constants/condition";
import { LISTING_COPY as T } from "@/constants/listings";
import { cn } from "@/lib/cn";
import { formatCount, formatListingPrice } from "@/lib/format";
import { Condition } from "./Condition";
import { Icon } from "./Icon";
import { SaveButton, SaveCount } from "./SaveButton";

// Figma: ListingCard · Size = Mobile (173) | Desktop (210) · Status = Available | Reserved.
// Width comes from the grid column; photo keeps the 4:5 ratio of both sizes (173×216, 210×262).
// The whole card is clickable through an invisible link stretched over it; the heart is a separate
// button above that link (a button can't live inside a link).
// Look (the pattern secondhand marketplaces share): no box, no dividers: the photo is the card, whitespace separates
// cards. The heart is a round button on the photo's top-right. Under it one tight, flowing text stack:
// title (2 lines max) → price → condition (4-dot meter) → where/when + interest counts (chats · saves · views,
// only above zero). Nothing is pinned to the bottom: without a box only the tops (the photos) need to line up.
type ListingCardProps = {
  href: string;
  title: string;
  price: number;
  condition: ConditionLevel;
  /** e.g. "Mapo-gu · 2h" */
  meta: string;
  likes: number;
  /** Chats that started and views (one per person per day). Shown only when above zero. */
  chats?: number;
  views?: number;
  /** For the heart. Without it the count is shown read-only (e.g. design showcase). */
  id?: string;
  /** Has the viewer saved it? */
  saved?: boolean;
  /** Viewer's own listing: count only, no heart button. */
  own?: boolean;
  photoUrl?: string | null;
  /** Cards visible without scrolling (first row): load the photo right away instead of lazily. */
  eager?: boolean;
  /** "sold" only appears on the Saved page (the feed hides sold listings). */
  status?: "available" | "reserved" | "sold";
  className?: string;
};

export function ListingCard({
  href,
  title,
  price,
  condition,
  meta,
  likes,
  chats = 0,
  views = 0,
  id,
  saved = false,
  own = false,
  photoUrl,
  status = "available",
  eager = false,
  className,
}: ListingCardProps) {
  const reserved = status === "reserved";
  const sold = status === "sold";

  return (
    <article
      className={cn(
        "group relative flex flex-col gap-3 rounded-md",
        "has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ink-strong has-[a:focus-visible]:ring-offset-4 has-[a:focus-visible]:ring-offset-bg",
        className,
      )}
    >
      <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-surface">
        {photoUrl ? (
          <Image
            // Storage photos are already small WebP thumbnails (compressed in the browser): serve as-is.
            unoptimized
            src={photoUrl}
            alt={title}
            fill
            sizes="(min-width: 1440px) 210px, 50vw"
            loading={eager ? "eager" : "lazy"}
            className="object-cover transition group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted">
            <Icon name="image" />
          </div>
        )}
        {(reserved || sold) && (
          <span
            className={cn(
              "absolute top-2 left-2 rounded-pill px-2.5 py-[5px] text-[13px] leading-4 font-semibold",
              sold ? "bg-ink-strong text-card" : "bg-action text-action-ink",
            )}
          >
            {sold ? "Sold" : "Reserved"}
          </span>
        )}
        {/* The one action: a round heart on the photo's top-right (status badges sit top-left). Not on my own
            listing: I can't save it. */}
        {id && !own && <SaveButton variant="round" listingId={id} initialSaved={saved} initialCount={likes} className="absolute top-2 right-2 z-10" />}
      </div>

      <div className="flex flex-col gap-1">
        <h3 className="type-label-m line-clamp-2 text-ink-strong">
          {/* Stretched link: its ::after covers the whole card. */}
          <Link href={href} className="outline-none after:absolute after:inset-0 after:content-['']">
            {title}
          </Link>
        </h3>
        <span className={cn("type-price-m", reserved || sold ? "text-muted" : "text-ink-strong")}>{formatListingPrice(price)}</span>
        <Condition level={condition} />

        {/* Last line, in the same flow (no divider, no pinning): where + when on the left, the interest counts on
            the right (chats · saves · views, each only once above zero). The location truncates first. */}
        <div className="flex items-center gap-2">
          <span className="type-meta min-w-0 flex-1 truncate text-muted">{meta}</span>
          <span className="flex shrink-0 items-center gap-2.5 text-muted">
            {chats > 0 && <Stat icon="chat" value={chats} label={T.chats(chats)} />}
            {id ? (
              <SaveCount listingId={id} initialSaved={saved} initialCount={likes} iconSize={STAT_ICON} />
            ) : (
              likes > 0 && <Stat icon="heart" value={likes} label={T.saves(likes)} />
            )}
            {views > 0 && <Stat icon="eye" value={views} label={T.views(views)} />}
          </span>
        </div>
      </div>
    </article>
  );
}

/** One icon size for the whole cluster (chats, views and the heart read as one set). Matches SaveButton's card heart. */
const STAT_ICON = 15;

/** Icon + compact number; screen readers hear the full phrase ("12 views"). */
function Stat({ icon, value, label }: { icon: "chat" | "eye" | "heart"; value: number; label: string }) {
  return (
    <span className="flex items-center gap-0.5">
      <Icon name={icon} size={STAT_ICON} />
      <span aria-hidden className="type-meta">
        {formatCount(value)}
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
