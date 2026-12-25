import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { DESKTOP_TABLE, EMPTY, MOBILE_LIST } from "@/components/admin/layout";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { ADMIN_COPY as T } from "@/constants/admin";
import { areaLabel } from "@/constants/areas";
import { formatMonthYear, userStatusChip } from "@/lib/admin/format";
import { getUsers } from "@/lib/admin/queries";
import { cn } from "@/lib/cn";
import { avatarUrl } from "@/lib/storage";

// A4 · Users: table (card, border, radius 16; row padding 12/20, gap 16) on desktop, row list on phones.
// ?q= searches name or email.
const COLS = "grid grid-cols-[minmax(0,1fr)_170px_120px_80px_80px_170px_90px_24px] items-center gap-4 px-5 py-3";

export default function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-surface" />}>
      <Users searchParams={searchParams} />
    </Suspense>
  );
}

async function Users({ searchParams }: { searchParams: PageProps<"/admin/users">["searchParams"] }) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q : undefined;
  await connection();
  const { total, users } = await getUsers(query);
  const now = new Date();

  return (
    <>
      <AdminHeader title={T.usersTitle} subtitle={T.accounts(total)} q={query} />
      {/* Desktop: the full table. */}
      <div className={DESKTOP_TABLE}>
        <div className="min-w-[1000px]">
          <div className={cn(COLS, "type-meta bg-surface text-muted")}>
            <span>{T.cols.user}</span>
            <span>{T.cols.area}</span>
            <span>{T.cols.verified}</span>
            <span>{T.cols.listings}</span>
            <span>{T.cols.reports}</span>
            <span>{T.cols.status}</span>
            <span>{T.cols.joined}</span>
            <span />
          </div>
          {users.length === 0 && <p className={EMPTY}>{T.noUsers}</p>}
          {users.map((u) => {
            const chip = userStatusChip(u, now);
            const reports = u._count.reportsAgainst;
            return (
              <Link key={u.id} href={`/admin/users/${u.id}`} className={cn(COLS, "border-t border-line hover:bg-surface")}>
                <span className="flex min-w-0 items-center gap-2.5">
                  <Avatar size={32} src={avatarUrl(u.image)} />
                  <span className="flex min-w-0 flex-col">
                    <span className="type-label-m truncate text-ink-strong">
                      {u.name || T.noName}
                      {u.role === "admin" && <Badge className="ml-1.5 align-middle">{T.roleAdmin}</Badge>}
                    </span>
                    <span className="type-meta truncate text-muted">{u.email}</span>
                  </span>
                </span>
                <span className="type-body-s truncate text-ink">{u.city ? areaLabel(u.city, u.district) : "—"}</span>
                <span>{u.accounts.length > 0 ? <Badge tone="success">Kakao</Badge> : <span className="type-body-s text-muted">—</span>}</span>
                <span className="type-body-s text-ink">{u._count.listings}</span>
                <span className={cn("type-label-m", reports > 0 ? "text-danger" : "text-muted")}>{reports}</span>
                <span>
                  <Badge tone={chip.tone}>{chip.label}</Badge>
                </span>
                <span className="type-body-s text-muted">{formatMonthYear(u.createdAt)}</span>
                <Icon name="chevron-right" size={18} className="justify-self-end text-muted" />
              </Link>
            );
          })}
        </div>
      </div>

      {/* Phones: one tappable row per person with what decides "look closer": status, verification, reports. */}
      <ul className={MOBILE_LIST}>
        {users.length === 0 && <li className={EMPTY}>{T.noUsers}</li>}
        {users.map((u) => {
          const chip = userStatusChip(u, now);
          const reports = u._count.reportsAgainst;
          return (
            <li key={u.id} className="border-b border-line last:border-b-0">
              <Link href={`/admin/users/${u.id}`} className="flex items-center gap-3 px-4 py-3.5 active:bg-surface">
                <Avatar size={40} src={avatarUrl(u.image)} />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="type-label-m flex items-center gap-1.5 text-ink-strong">
                    <span className="truncate">{u.name || T.noName}</span>
                    {u.role === "admin" && <Badge>{T.roleAdmin}</Badge>}
                  </span>
                  <span className="type-meta truncate text-muted">{u.email}</span>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={chip.tone}>{chip.label}</Badge>
                    {u.accounts.length > 0 && <Badge tone="success">Kakao</Badge>}
                    {reports > 0 && <span className="type-label-s text-danger">{T.reportsCount(reports)}</span>}
                  </span>
                </div>
                <Icon name="chevron-right" size={18} className="text-muted" />
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
