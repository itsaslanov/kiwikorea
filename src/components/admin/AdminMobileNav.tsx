"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Wordmark } from "@/components/layout/Wordmark";
import { Avatar } from "@/components/ui/Avatar";
import { BottomSheet } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { ADMIN_COPY, ADMIN_NAV, isAdminNavActive } from "@/constants/admin";
import { cn } from "@/lib/cn";

// Admin on a phone (below lg). Same building blocks as the app's mobile shell:
// - AdminTopBar: 56 high, card, bottom border, sticky. Brand + "Admin" pill, my avatar.
// - AdminTabBar: the app's tab bar (56 tabs + safe-area padding, fixed). The four daily sections get a tab
//   (Reports carries the open count), the rest live under "More" in a bottom sheet, one thumb away.

const T = ADMIN_COPY.nav;
const TABS = ADMIN_NAV.filter((n) => n.tab);
const MORE = ADMIN_NAV.filter((n) => !n.tab);

export function AdminTopBar({ me }: { me: { name: string; avatarUrl: string | null } }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-card px-4 lg:hidden">
      <Wordmark />
      <span className="type-label-s rounded-pill bg-surface px-2 py-[3px] text-muted">{ADMIN_COPY.admin}</span>
      <span className="flex-1" />
      <Avatar size={32} src={me.avatarUrl} alt={me.name} />
    </header>
  );
}

function CountBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="type-label-s absolute -top-1.5 left-1/2 ml-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-pill bg-danger-solid px-1 text-action-ink">
      {count > 99 ? "99+" : count}
    </span>
  );
}

export function AdminTabBar({ openReports }: { openReports: number }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = MORE.some((n) => isAdminNavActive(pathname, n.href));
  const tab = (active: boolean) => cn("flex h-14 flex-1 flex-col items-center justify-center gap-1", active ? "text-ink-strong" : "text-muted");

  return (
    <>
      <nav
        aria-label={T.label}
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-card px-2 pb-[max(12px,env(safe-area-inset-bottom))] lg:hidden"
      >
        {TABS.map(({ href, label, icon }) => {
          const active = isAdminNavActive(pathname, href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined} className={tab(active)}>
              <span className="relative">
                <Icon name={icon} size={22} />
                {href === "/admin/reports" && <CountBadge count={openReports} />}
              </span>
              <span className="type-label-s">{label}</span>
            </Link>
          );
        })}
        <button type="button" onClick={() => setMoreOpen(true)} aria-haspopup="dialog" aria-expanded={moreOpen} className={tab(moreActive)}>
          <Icon name="more" size={22} />
          <span className="type-label-s">{T.more}</span>
        </button>
      </nav>

      <BottomSheet open={moreOpen} onClose={() => setMoreOpen(false)} title={T.moreTitle} className="lg:hidden">
        <nav aria-label={T.moreTitle} className="-mx-2 flex flex-col">
          {MORE.map(({ href, label, icon }) => {
            const active = isAdminNavActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMoreOpen(false)}
                aria-current={active ? "page" : undefined}
                className={cn("flex h-12 items-center gap-3 rounded-md px-3", active ? "type-label-m bg-surface text-ink-strong" : "type-body-m text-ink hover:bg-surface")}
              >
                <Icon name={icon} size={20} />
                {label}
              </Link>
            );
          })}
          <hr className="mx-3 my-2 border-line" />
          <Link href="/" onClick={() => setMoreOpen(false)} className="type-body-m flex h-12 items-center gap-3 rounded-md px-3 text-ink hover:bg-surface">
            <Icon name="chevron-left" size={20} />
            {T.backToSite}
          </Link>
        </nav>
      </BottomSheet>
    </>
  );
}
