import Link from "next/link";
import { Suspense } from "react";
import { AdminActionButton } from "@/components/admin/AdminActionButton";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { DESKTOP_TABLE, EMPTY, MOBILE_LIST, MOBILE_ROW, SCROLL_ROW } from "@/components/admin/layout";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { ADMIN_COPY as T } from "@/constants/admin";
import { setReviewHidden } from "@/lib/admin/actions";
import { getAdminReviews, type ReviewFilter } from "@/lib/admin/queries";
import { cn } from "@/lib/cn";

// A6 · Reviews: Review 220 · Rating 80 · Text (fill) · Flag 180 · action 80 (desktop table), row list on phones.
// ?show=flagged|hidden
const COLS = "grid grid-cols-[220px_80px_minmax(0,1fr)_180px_80px] items-center gap-4 px-5 py-3";
const FILTERS: ReviewFilter[] = ["all", "flagged", "hidden"];

export default function AdminReviewsPage({ searchParams }: PageProps<"/admin/reviews">) {
  return (
    <>
      <AdminHeader title={T.reviewsTitle} subtitle={T.reviewsIntro} />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-surface" />}>
        <Reviews searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Reviews({ searchParams }: { searchParams: PageProps<"/admin/reviews">["searchParams"] }) {
  const { show } = await searchParams;
  const filter = FILTERS.find((f) => f === show) ?? "all";
  const rows = await getAdminReviews(filter);
  const flagsOf = (r: (typeof rows)[number]) => (
    <>
      {r.hiddenAt && <Badge>{T.hidden}</Badge>}
      {r.swap && <Badge tone="warning">{T.flagSwap}</Badge>}
      {r.abusive && <Badge tone="danger">{T.flagAbusive}</Badge>}
    </>
  );
  const hideButton = (r: (typeof rows)[number]) => {
    const flagged = r.swap || r.abusive;
    return (
      <AdminActionButton
        action={setReviewHidden.bind(null, r.id, !r.hiddenAt, flagged ? (r.abusive ? T.flagAbusive : T.flagSwap) : "")}
        label={r.hiddenAt ? T.unhide : T.hide}
        tone={!r.hiddenAt && flagged ? "danger" : "muted"}
      />
    );
  };
  const people = (r: (typeof rows)[number]) => (
    <>
      <Link href={`/admin/users/${r.reviewerId}`} className="relative z-10 hover:underline">
        {r.reviewer.name}
      </Link>
      {" → "}
      <Link href={`/admin/users/${r.revieweeId}`} className="relative z-10 hover:underline">
        {r.reviewee.name}
      </Link>
    </>
  );

  return (
    <>
      <div className={SCROLL_ROW}>
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={f === "all" ? "/admin/reviews" : `/admin/reviews?show=${f}`}
            aria-current={f === filter ? "page" : undefined}
            className={cn(
              "type-label-s shrink-0 rounded-pill px-3 py-2 whitespace-nowrap sm:py-1.5",
              f === filter ? "bg-ink-strong text-card" : "bg-surface text-muted hover:text-ink",
            )}
          >
            {T.reviewFilters[f]}
          </Link>
        ))}
      </div>

      {/* Phones: one row per review: who → whom, stars, the text, flags and Hide. */}
      <ul className={MOBILE_LIST}>
        {rows.length === 0 && <li className={EMPTY}>{T.noReviews}</li>}
        {rows.map((r) => (
          <li key={r.id} className={cn(MOBILE_ROW, "flex-col gap-1.5", r.hiddenAt && "opacity-60")}>
            <div className="flex items-start gap-2">
              <span className="type-label-m min-w-0 flex-1 break-words text-ink-strong">{people(r)}</span>
              <span className="flex shrink-0 items-center gap-1 text-ink-strong">
                <Icon name="star" size={16} filled className="text-star" />
                <span className="type-label-m">{r.rating.toFixed(1)}</span>
              </span>
            </div>
            <span className="type-meta truncate text-muted">{r.listing.title}</span>
            <p className={cn("type-body-s line-clamp-3 break-words", r.body ? "text-ink" : "text-muted")}>{r.body || T.noText}</p>
            <div className="flex items-center gap-1.5">
              <span className="flex flex-1 flex-wrap gap-1">{flagsOf(r)}</span>
              {hideButton(r)}
            </div>
          </li>
        ))}
      </ul>

      {/* Desktop: the full table. */}
      <div className={DESKTOP_TABLE}>
        <div className="min-w-[900px]">
          <div className={cn(COLS, "type-meta bg-surface text-muted")}>
            <span>{T.reviewCols.review}</span>
            <span>{T.reviewCols.rating}</span>
            <span>{T.reviewCols.text}</span>
            <span>{T.reviewCols.flag}</span>
            <span />
          </div>
          {rows.length === 0 && <p className={EMPTY}>{T.noReviews}</p>}
          {rows.map((r) => {
            const flagged = r.swap || r.abusive;
            return (
              <div key={r.id} className={cn(COLS, "border-t border-line", r.hiddenAt && "opacity-60")}>
                <span className="flex min-w-0 flex-col">
                  <span className="type-label-m truncate text-ink-strong">{people(r)}</span>
                  <span className="type-meta truncate text-muted">{r.listing.title}</span>
                </span>
                <span className="flex items-center gap-1 text-ink-strong">
                  <Icon name="star" size={16} filled className="text-star" />
                  <span className="type-label-m">{r.rating.toFixed(1)}</span>
                </span>
                <span className={cn("type-body-s line-clamp-2", r.body ? "text-ink" : "text-muted")}>{r.body || T.noText}</span>
                <span className="flex flex-wrap gap-1">
                  {flagsOf(r)}
                  {!flagged && !r.hiddenAt && <span className="type-body-s text-muted">—</span>}
                </span>
                {hideButton(r)}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
