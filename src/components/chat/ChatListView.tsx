"use client";

/* eslint-disable @next/next/no-img-element -- 44px listing thumbnails */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { buttonStyles } from "@/components/ui/Button";
import { chipStyles } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { CHAT_CONFIG, CHAT_COPY as T } from "@/constants/chat";
import { usePolling } from "@/hooks/usePolling";
import { usePollTiming, useUserEvents } from "@/hooks/useRealtime";
import { cn } from "@/lib/cn";
import { pollChatList } from "@/lib/chat/actions";
import type { ChatListItem } from "@/lib/chat/types";

// Figma M29 · Chats (mobile) and the D3 "conversations" pane (desktop, 360 wide).
// Search (44, surface, radius 12) · filter chips All / Buying / Selling / Unread N ·
// rows (padding 12/0, gap 12): avatar 48 · name Label/M + time Meta (brand when unread) · last message Body/S
// (ink-strong when unread) + unread badge (20 brand circle) · listing thumb 44 radius 8. Empty: M35.
// Refreshes on a live "chat" signal; polling every 15s (30s+ while live updates are connected) is the safety net.
type Filter = "all" | "buying" | "selling" | "unread";

const timeFmt = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
function shortTime(iso: string) {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString() ? timeFmt.format(d) : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function ChatListView({ initial, variant }: { initial: ChatListItem[]; variant: "page" | "sidebar" }) {
  const pathname = usePathname();
  const [items, setItems] = useState(initial);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const pollNow = usePolling(
    async () => {
      const res = await pollChatList();
      if (!res.ok) return false;
      const changed = JSON.stringify(res.items) !== JSON.stringify(items);
      setItems(res.items);
      return changed;
    },
    usePollTiming({ baseMs: CHAT_CONFIG.listPollMs, maxMs: CHAT_CONFIG.maxPollMs }),
  );
  // Live: one of my chats changed (new message, edit, read) → refresh the list now.
  useUserEvents((event) => event.type === "chat" && pollNow());

  const unreadTotal = items.filter((i) => i.unread > 0).length;
  const q = query.trim().toLowerCase();
  const shown = items.filter(
    (i) =>
      (filter === "all" || (filter === "unread" ? i.unread > 0 : i.role === filter)) &&
      (!q || i.otherName.toLowerCase().includes(q) || i.listingTitle.toLowerCase().includes(q)),
  );

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3.5 px-2 pt-20 pb-10 text-center">
        <span className="flex size-[72px] items-center justify-center rounded-full bg-surface text-ink">
          <Icon name="chat" size={28} />
        </span>
        <h2 className="type-h2 text-ink-strong">{T.emptyTitle}</h2>
        <p className="type-body-m max-w-sm text-muted">{T.emptyText}</p>
        <Link href="/" className={buttonStyles({ size: "m" })}>
          {T.browse}
        </Link>
      </div>
    );
  }

  const filters: Array<[Filter, string]> = [
    ["all", T.filters.all],
    ["buying", T.filters.buying],
    ["selling", T.filters.selling],
    ["unread", unreadTotal > 0 ? `${T.filters.unread} ${unreadTotal}` : T.filters.unread],
  ];

  return (
    <div className={cn("flex flex-col gap-4", variant === "sidebar" && "px-4 pt-4")}>
      <label className="flex h-11 items-center gap-2 rounded-md bg-surface px-3.5 text-muted">
        <Icon name="search" size={18} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={T.searchChats}
          className="type-body-m h-full min-w-0 flex-1 bg-transparent text-ink-strong outline-none placeholder:text-muted"
        />
      </label>

      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {filters.map(([value, label]) => (
          <button key={value} type="button" onClick={() => setFilter(value)} className={chipStyles({ variant: "filter", selected: filter === value })}>
            {label}
          </button>
        ))}
      </div>

      <ul className="flex flex-col">
        {shown.map((i) => {
          const active = pathname === `/chat/${i.roomId}`;
          const unread = i.unread > 0;
          return (
            <li key={i.roomId}>
              <Link href={`/chat/${i.roomId}`} className={cn("-mx-2 flex items-center gap-3 rounded-md px-2 py-3", active ? "bg-surface" : "hover:bg-surface/60")}>
                <Avatar size={48} src={i.otherAvatarUrl} />
                <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
                  <div className="flex items-baseline gap-2">
                    <span className="type-label-m flex-1 truncate text-ink-strong">{i.otherName}</span>
                    <span className={cn("type-meta shrink-0", unread ? "text-brand" : "text-muted")}>{shortTime(i.lastMessageAt)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn("type-body-s flex-1 truncate", unread ? "text-ink-strong" : "text-muted")}>{i.lastMessage}</span>
                    {unread && (
                      <span className="type-label-s flex size-5 shrink-0 items-center justify-center rounded-full bg-action text-action-ink">{i.unread > 9 ? "9+" : i.unread}</span>
                    )}
                  </div>
                </div>
                {i.listingThumbUrl ? (
                  <img src={i.listingThumbUrl} alt="" className="size-11 shrink-0 rounded-sm object-cover" />
                ) : (
                  <span className="size-11 shrink-0 rounded-sm bg-surface" />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
