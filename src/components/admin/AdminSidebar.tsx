"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "@/components/layout/Wordmark";
import { Avatar } from "@/components/ui/Avatar";
import { Icon } from "@/components/ui/Icon";
import { ADMIN_COPY, ADMIN_NAV, isAdminNavActive } from "@/constants/admin";
import { cn } from "@/lib/cn";

// Desktop (lg+) sidebar. Figma A1–A7: 248 wide, card, right border, padding 24/16, gap 4.
// Nav item: padding 10/12, gap 10, radius 10; selected = surface + Label/M ink-strong, else Body/M ink.
// Fixed to the viewport (not sticky): it always spans the full screen height, however tall the page is, and
// the shell offsets its content by the same width. Phones use AdminTopBar + AdminTabBar instead.
export function AdminSidebar({ openReports, me }: { openReports: number; me: { name: string; avatarUrl: string | null } }) {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col gap-1 overflow-y-auto border-r border-line bg-card px-4 py-6 lg:flex">
      <div className="flex items-center gap-2 pb-5 pl-2">
        <Wordmark />
        <span className="type-label-s rounded-pill bg-surface px-2 py-[3px] text-muted">{ADMIN_COPY.admin}</span>
      </div>

      <nav aria-label={ADMIN_COPY.nav.label} className="flex flex-col gap-1">
        {ADMIN_NAV.map(({ href, label, icon }) => {
          const active = isAdminNavActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-3 py-2.5 transition",
                active ? "type-label-m bg-surface text-ink-strong" : "type-body-m text-ink hover:bg-surface",
              )}
            >
              <Icon name={icon} size={20} />
              <span className="flex-1">{label}</span>
              {href === "/admin/reports" && openReports > 0 && (
                <span className="type-label-s rounded-pill bg-danger-soft px-2 py-[3px] text-danger">{openReports}</span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex items-center gap-2.5 p-2">
        <Avatar size={32} src={me.avatarUrl} alt="" />
        <div className="flex min-w-0 flex-col">
          <span className="type-label-m truncate text-ink-strong">{me.name}</span>
          <span className="type-meta text-muted">{ADMIN_COPY.roleAdmin}</span>
        </div>
      </div>
    </aside>
  );
}
