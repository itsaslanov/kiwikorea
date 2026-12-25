"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { buttonStyles } from "@/components/ui/Button";
import { ListingCard } from "@/components/ui/ListingCard";
import { HOME_COPY } from "@/constants/copy";
import { FEED_AUTO_PAGES, FEED_EAGER_CARDS } from "@/constants/feed";
import type { FeedCard } from "@/lib/listings/filters";
import { cn } from "@/lib/cn";
import { loadFeedPage } from "@/lib/listings/feed-actions";
import { feedGridClass } from "./grid";

// Home feed list. The first page comes from the server; the next pages load
// automatically while scrolling (FEED_AUTO_PAGES in total), then the "Load more items"
// button takes over so the footer stays reachable (product rule).
// A failed load stops auto-loading and shows the button as a retry (an error thrown inside the transition would
// otherwise replace the whole feed with the error page).
export function FeedList({ initialItems, initialCursor, query, emptyText = HOME_COPY.empty }: { initialItems: FeedCard[]; initialCursor: string | null; query: string; emptyText?: string }) {
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [pages, setPages] = useState(1);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const sentinel = useRef<HTMLDivElement>(null);
  const loading = useRef(false); // the observer can fire again before `pending` re-renders

  const loadMore = () => {
    if (!cursor || pending || loading.current) return;
    loading.current = true;
    setFailed(false);
    startTransition(async () => {
      try {
        const next = await loadFeedPage(query, cursor);
        setItems((prev) => [...prev, ...next.items]);
        setCursor(next.nextCursor);
        setPages((p) => p + 1);
      } catch {
        setFailed(true);
      } finally {
        loading.current = false;
      }
    });
  };

  const autoLoad = cursor !== null && pages < FEED_AUTO_PAGES && !failed;

  useEffect(() => {
    if (!autoLoad || !sentinel.current) return;
    const observer = new IntersectionObserver((entries) => entries[0]?.isIntersecting && loadMore(), { rootMargin: "400px" });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  });

  if (items.length === 0) {
    return <p className="type-body-m mx-auto max-w-sm py-12 text-center text-balance text-muted">{emptyText}</p>;
  }

  return (
    <>
      <div className={feedGridClass}>
        {items.map((l, i) => (
          <ListingCard
            key={l.id}
            id={l.id}
            saved={l.saved}
            own={l.own}
            eager={i < FEED_EAGER_CARDS}
            href={`/listings/${l.id}`}
            title={l.title}
            price={l.price}
            condition={l.condition}
            likes={l.likes}
            chats={l.chats}
            views={l.views}
            photoUrl={l.photoUrl}
            status={l.status}
            meta={l.meta}
          />
        ))}
      </div>

      {autoLoad && <div ref={sentinel} aria-hidden="true" className="h-px" />}

      {/* Figma "load more": padding 24/0/8/0, gap 10, Secondary M 220 + Body/S hint. */}
      {cursor && !autoLoad && (
        <div className="flex flex-col items-center gap-2.5 pt-6 pb-2">
          <button type="button" onClick={loadMore} disabled={pending} className={buttonStyles({ type: "secondary", size: "m", className: "w-[220px]" })}>
            {pending ? HOME_COPY.loading : HOME_COPY.loadMore}
          </button>
          <p role={failed ? "alert" : undefined} className={cn("type-body-s", failed ? "text-danger" : "text-muted")}>
            {failed ? HOME_COPY.loadFailed : HOME_COPY.loadMoreHint}
          </p>
        </div>
      )}
    </>
  );
}
