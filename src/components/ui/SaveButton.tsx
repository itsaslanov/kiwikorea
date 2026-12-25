"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useSyncExternalStore, useTransition } from "react";
import { LISTING_COPY } from "@/constants/listings";
import { setSaved } from "@/lib/favorites/actions";
import { getSaveState, setSaveState, subscribeSaveState, type SaveState } from "@/lib/favorites/save-store";
import { cn } from "@/lib/cn";
import { Icon } from "./Icon";

// The heart (save) button. Updates instantly, then confirms with the server; rolls back on error.
// All buttons for the same listing share one state (src/lib/favorites/save-store.ts).
// A failed request (network) rolls back and shows "tap to try again"; retrying is safe because the
// action sets the DESIRED state, so a request that did commit just gets confirmed.
// Logged-out visitors go to /login and come back to this page.
// variant "card":  inline heart + count when above 0 (Meta muted), for compact rows
// variant "round": 40px circle on a photo: the listing page gallery (M2 "btn/heart") and every ListingCard
// variant "box":   48px bordered square next to "Chat with seller" (D2 "btn/heart")
type Props = {
  listingId: string;
  initialSaved: boolean;
  initialCount: number;
  variant?: "card" | "round" | "box";
  /** Own listing: show the count only, no button. */
  disabled?: boolean;
  className?: string;
};

/** The shared saved state + count for one listing (every heart and count for it stays in step). */
function useSaveState(listingId: string, initialSaved: boolean, initialCount: number) {
  const initial = useMemo<SaveState>(() => ({ saved: initialSaved, count: initialCount }), [initialSaved, initialCount]);
  const subscribe = useCallback((notify: () => void) => subscribeSaveState(listingId, notify), [listingId]);
  return useSyncExternalStore(subscribe, () => getSaveState(listingId) ?? initial, () => initial);
}

/**
 * Read-only save count for a card's interest row ("♡ 3"), shown only above zero. Follows the heart button on the
 * same card instantly (shared state), so tapping the photo heart updates the number at once.
 */
export function SaveCount({ listingId, initialSaved, initialCount, iconSize = 15 }: { listingId: string; initialSaved: boolean; initialCount: number; iconSize?: number }) {
  const { count } = useSaveState(listingId, initialSaved, initialCount);
  if (count === 0) return null;
  return (
    <span className="flex items-center gap-0.5">
      <Icon name="heart" size={iconSize} />
      <span aria-hidden className="type-meta">
        {count}
      </span>
      <span className="sr-only">{LISTING_COPY.saves(count)}</span>
    </span>
  );
}

export function SaveButton({ listingId, initialSaved, initialCount, variant = "card", disabled, className }: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const { saved, count, failed } = useSaveState(listingId, initialSaved, initialCount);

  function onClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const before = { saved, count };
    const next = !saved;
    setSaveState(listingId, { saved: next, count: Math.max(0, count + (next ? 1 : -1)) });

    startTransition(async () => {
      try {
        const res = await setSaved(listingId, next);
        if (res.ok) {
          setSaveState(listingId, { saved: res.saved, count: res.count });
          return;
        }
        setSaveState(listingId, before); // roll back
        if (res.error === "login") router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      } catch {
        setSaveState(listingId, { ...before, failed: true }); // network error: roll back, offer a retry
      }
    });
  }

  const label = failed ? "Couldn't save. Tap to try again." : saved ? "Remove from saved" : "Save";
  // Card: 15px, the same size as the chats / views icons it sits next to on the card's meta line.
  const heart = <Icon name="heart" size={variant === "card" ? 15 : 20} filled={saved} className={saved ? "text-danger" : undefined} />;

  if (variant === "card") {
    // No "0" next to an empty heart: a zero reads as noise (or a bad sign) on a feed; the count appears once it exists.
    const content = (
      <>
        {heart}
        {count > 0 && <span className="type-meta">{count}</span>}
      </>
    );
    // Own listing: the same heart in the same place (every card keeps one rhythm), read-only.
    return disabled ? (
      <span className={cn("flex items-center gap-0.5 text-muted", className)} aria-label={LISTING_COPY.saves(count)} role="img">
        {content}
      </span>
    ) : (
      // Tap area bigger than the icon (about 36×36), pulled back with negative margins so the meta line keeps its height.
      <button
        type="button"
        onClick={onClick}
        aria-pressed={saved}
        aria-label={label}
        title={failed ? label : undefined}
        className={cn("-m-2.5 flex items-center gap-0.5 p-2.5", failed ? "text-danger" : "text-muted", className)}
      >
        {content}
      </button>
    );
  }

  if (disabled) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      aria-label={label}
      title={failed ? label : undefined}
      className={cn(
        "flex shrink-0 items-center justify-center",
        failed ? "text-danger" : "text-ink",
        variant === "round" ? "size-10 rounded-full bg-card shadow-sm dark:shadow-none dark:ring-1 dark:ring-line" : "size-12 rounded-md border border-line bg-card hover:bg-surface",
        className,
      )}
    >
      {heart}
    </button>
  );
}
