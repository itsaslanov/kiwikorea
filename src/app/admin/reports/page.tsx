import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { SCROLL_ROW } from "@/components/admin/layout";
import { ReportDecision } from "@/components/admin/ReportDecision";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { ADMIN_COPY as T } from "@/constants/admin";
import { CATEGORIES } from "@/constants/categories";
import { getReportQueue, getReportTarget, type ReportFilter } from "@/lib/admin/queries";
import { cn } from "@/lib/cn";
import { formatListingPrice, formatTimeAgo } from "@/lib/format";
import { getSession } from "@/lib/session";
import { publicUrl, thumbKeyFor } from "@/lib/storage";

// A2 · Reports: queue (420 wide) grouped by target + detail panel. ?filter=all|listing|user|hidden&target=listing:<id>
const FILTERS: ReportFilter[] = ["all", "listing", "user", "hidden"];

export default function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  return (
    <>
      <AdminHeader title={T.reportsTitle} subtitle={T.reportsIntro} />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-surface" />}>
        <Reports searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Reports({ searchParams }: { searchParams: PageProps<"/admin/reports">["searchParams"] }) {
  const sp = await searchParams;
  await connection();
  const filter = FILTERS.find((f) => f === sp.filter) ?? "all";
  const { items, counts } = await getReportQueue(filter);

  const [selType, selId] = typeof sp.target === "string" ? sp.target.split(":") : [];
  const picked = items.find((i) => i.type === selType && i.targetId === selId);
  // Desktop shows queue + detail side by side (first report preselected). Phones show one at a time: the queue,
  // or the report someone tapped (?target=), with a way back.
  const selected = picked ?? items[0];
  const now = new Date();
  const href = (f: ReportFilter, target?: string) => `/admin/reports?${new URLSearchParams({ ...(f !== "all" && { filter: f }), ...(target && { target }) })}`;

  return (
    <>
      {/* filters: chips padding 6/12, pill, Label/S. Selected = ink-strong bg. Auto-hidden = danger tint.
          Phones: one row that scrolls sideways (edge to edge) instead of wrapping. Hidden while a report is open there. */}
      <div className={cn(SCROLL_ROW, picked && "max-lg:hidden")}>
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={href(f)}
            aria-current={f === filter ? "page" : undefined}
            className={cn(
              "type-label-s shrink-0 rounded-pill px-3 py-2 whitespace-nowrap sm:py-1.5",
              f === filter ? "bg-ink-strong text-card" : f === "hidden" ? "bg-danger-soft text-danger" : "bg-surface text-muted hover:text-ink",
            )}
          >
            {T.filters[f]} {counts[f]}
          </Link>
        ))}
      </div>

      {items.length === 0 ? (
        <p className="type-body-m rounded-lg border border-line bg-card p-10 text-center text-muted">{T.noReports}</p>
      ) : (
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          <ul className={cn("w-full overflow-hidden rounded-lg border border-line bg-card lg:w-[420px] lg:shrink-0", picked && "max-lg:hidden")}>
            {items.map((r) => {
              const active = r === selected;
              return (
                <li key={r.key} className="border-b border-line last:border-b-0">
                  <Link href={href(filter, r.key)} aria-current={active ? "true" : undefined} className={cn("flex gap-3 px-4 py-4 sm:px-5", active ? "lg:bg-surface" : "hover:bg-surface")}>
                    {r.type === "listing" ? <Thumb photoKey={r.photoKey} size={48} /> : <Avatar size={48} />}
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex gap-1.5">
                        <Badge>{r.type === "listing" ? T.typeListing : T.typeUser}</Badge>
                        {r.autoHidden && <Badge tone="danger">{T.autoHidden}</Badge>}
                      </div>
                      <span className="type-label-m truncate text-ink-strong">{r.label}</span>
                      <span className="type-body-s truncate text-danger">{r.topReason}</span>
                      <span className="type-meta text-muted">
                        {T.reportsCount(r.count)} · {formatTimeAgo(r.newest, now)} ago
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
          {selected && <Detail type={selected.type} targetId={selected.targetId} backHref={href(filter)} now={now} className={picked ? undefined : "max-lg:hidden"} />}
        </div>
      )}
    </>
  );
}

function Thumb({ photoKey, size }: { photoKey: string | null; size: 48 | 96 }) {
  return (
    <div className="relative shrink-0 overflow-hidden rounded-sm bg-surface" style={{ width: size, height: size }}>
      {photoKey ? (
        <Image unoptimized src={publicUrl(thumbKeyFor(photoKey))} alt="" fill sizes={`${size}px`} className="object-cover" />
      ) : (
        <Icon name="tag" size={20} className="absolute inset-0 m-auto text-muted" />
      )}
    </div>
  );
}

async function Detail({ type, targetId, backHref, now, className }: { type: "listing" | "user"; targetId: string; backHref: string; now: Date; className?: string }) {
  const [t, session] = await Promise.all([getReportTarget(type, targetId), getSession()]);
  if (!t) return null;
  const listing = t.listing;
  const isSelf = session?.user.id === t.user.id;

  return (
    <section className={cn("flex min-w-0 flex-1 flex-col gap-5 rounded-lg border border-line bg-card p-4 sm:p-6", className)}>
      {/* Phones: the detail replaces the queue, so give a way back. */}
      <Link href={backHref} className="type-label-m -mt-1 flex items-center gap-1 self-start py-1 text-ink-strong lg:hidden">
        <Icon name="chevron-left" size={18} />
        {T.backToQueue}
      </Link>
      <div className="flex gap-3 sm:gap-4">
        {listing ? <Thumb photoKey={listing.photos[0]?.key ?? null} size={96} /> : <Avatar size={72} />}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap gap-1.5">
            <Badge>{listing ? T.typeListing : T.typeUser}</Badge>
            {listing?.hiddenAt && <Badge tone="danger">{listing.hiddenReason === "auto" ? T.autoHidden : T.hidden}</Badge>}
          </div>
          <h2 className="type-h3 break-words text-ink-strong sm:type-h2">
            {listing ? `${listing.title} – ${formatListingPrice(listing.price)}` : t.user.name}
          </h2>
          {listing && (
            <p className="type-body-s text-muted">
              {CATEGORIES.find((c) => c.slug === listing.category)?.label} · Posted {formatTimeAgo(listing.createdAt, now)} ago
            </p>
          )}
          <p className="type-body-s text-ink">
            {listing ? T.seller(t.user.name) : T.typeUser} · joined {formatTimeAgo(t.user.createdAt, now)} ago
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
            {listing && (
              <Link href={`/listings/${listing.id}`} target="_blank" className="type-label-s text-ink-strong underline">
                {T.openListing}
              </Link>
            )}
            <Link href={`/admin/users/${t.user.id}`} className="type-label-s text-ink-strong underline">
              {T.openUser}
            </Link>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <h3 className="type-h3 text-ink-strong">{T.whyReported}</h3>
        {t.reasons.map((r, i) => (
          <div key={r.label} className="flex items-center gap-2">
            <span className="type-body-m text-ink">{r.label}</span>
            <Badge tone={i === 0 && r.count > 1 ? "danger" : "neutral"}>×{r.count}</Badge>
          </div>
        ))}
      </div>

      {t.messages.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="type-h3 text-ink-strong">{T.reportedMessages}</h3>
          {t.messages.map((m) => (
            <div key={m.seq} className="flex flex-col gap-1 rounded-md border border-line px-3.5 py-3">
              <p className="type-body-m whitespace-pre-wrap break-words text-ink-strong">“{m.text}”</p>
              <p className="type-meta text-muted">
                {formatTimeAgo(m.at, now)} ago
                {m.deleted ? ` · ${T.messageDeleted}` : m.current !== undefined && m.current !== null ? ` · ${T.messageEditedTo(m.current)}` : ""}
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <h3 className="type-h3 text-ink-strong">{T.reporterNotes}</h3>
        {t.notes.length === 0 ? (
          <p className="type-body-s text-muted">{T.noNotes}</p>
        ) : (
          t.notes.map((n, i) => (
            <blockquote key={i} className="type-body-s rounded-md bg-surface px-3.5 py-3 text-ink">
              “{n.text}” <span className="text-muted">· {n.by}</span>
            </blockquote>
          ))
        )}
      </div>

      <ReportDecision key={`${type}:${targetId}`} type={type} targetId={targetId} hidden={!!listing?.hiddenAt} isSelf={isSelf} backHref={backHref} />
    </section>
  );
}
