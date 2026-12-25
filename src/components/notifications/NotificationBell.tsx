"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/ui/Icon";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { NOTIFICATIONS, NOTIFICATION_COPY as T } from "@/constants/notifications";
import { usePolling } from "@/hooks/usePolling";
import { usePollTiming, useUserEvents } from "@/hooks/useRealtime";
import { cn } from "@/lib/cn";
import { loadNotifications, markAllNotificationsRead, pollUnreadNotifications } from "@/lib/notifications/actions";
import type { NotificationItem } from "@/lib/notifications/types";
import { NotificationList } from "./NotificationList";

// Bell with an unread badge. Re-counts on a live "notification" signal; polling (paused while the tab is hidden,
// backing off while nothing changes, slower while live updates are connected) is the safety net.
// "link" (mobile app bars, M1 / M25): goes to /me/notifications (M33).
// "dropdown" (desktop top nav): opens the D29 panel (400 wide, card, border, radius 16, padding 20, gap 12).
// Logged out: the poll fails quietly and the bell is a plain link (the page asks to log in).

function Badge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="type-label-s absolute top-0.5 right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-pill bg-danger-solid px-1 text-action-ink">
      {count > 9 ? "9+" : count}
    </span>
  );
}

export function NotificationBell({ variant, className }: { variant: "link" | "dropdown"; className?: string }) {
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const countRef = useRef(0);

  const poll = usePolling(
    async () => {
      const res = await pollUnreadNotifications();
      if (!res.ok) return false;
      const changed = res.count !== countRef.current;
      countRef.current = res.count;
      setCount(res.count);
      return changed;
    },
    usePollTiming({ baseMs: NOTIFICATIONS.pollMs, maxMs: NOTIFICATIONS.maxPollMs }),
  );
  // First count right away, not after the first interval.
  useEffect(() => poll(), [poll]);
  // Live: a notification arrived or was read elsewhere → re-count now.
  useUserEvents((event) => event.type === "notification" && poll());

  // Dropdown: close on outside click / Esc.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const button = "relative flex size-11 items-center justify-center rounded-full text-ink hover:bg-surface";

  if (variant === "link") {
    return (
      <Link href="/me/notifications" className={cn(button, className)}>
        <Icon name="bell" label={T.open(count)} />
        <Badge count={count} />
      </Link>
    );
  }

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      setItems(null);
      startTransition(async () => {
        const res = await loadNotifications().catch(() => null);
        if (res?.ok) setItems(res.items);
        else router.push("/login?next=/me/notifications");
      });
    }
  };

  const markAll = () =>
    startTransition(async () => {
      await markAllNotificationsRead().catch(() => null);
      setItems((list) => list?.map((n) => ({ ...n, unread: false })) ?? null);
      countRef.current = 0;
      setCount(0);
    });

  return (
    <div ref={root} className={cn("relative", className)}>
      <button type="button" onClick={toggle} aria-expanded={open} aria-haspopup="dialog" className={button}>
        <Icon name="bell" label={T.open(count)} />
        <Badge count={count} />
      </button>
      {open && (
        <div role="dialog" aria-label={T.title} className="absolute top-full right-0 z-50 mt-2 flex max-h-[70vh] w-[400px] flex-col gap-3 overflow-y-auto rounded-[16px] border border-line bg-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="type-h3 text-ink-strong">{T.title}</h2>
            {count > 0 && (
              <button type="button" disabled={pending} onClick={markAll} className="type-label-s text-brand hover:underline disabled:opacity-50">
                {T.markAllRead}
              </button>
            )}
          </div>
          {items === null ? (
            <SkeletonRegion className="flex flex-col gap-3 py-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex gap-3">
                  <Skeleton className="size-10 rounded-full" />
                  <span className="flex flex-1 flex-col gap-1.5 pt-1">
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </span>
                </div>
              ))}
            </SkeletonRegion>
          ) : (
            <NotificationList
              items={items}
              onOpen={() => {
                setOpen(false);
                poll();
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}
