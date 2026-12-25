import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { ListingsChart } from "@/components/admin/ListingsChart";
import { buttonStyles } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ACTION_LABELS, ADMIN_COPY as T } from "@/constants/admin";
import { formatLongDay, kstHour } from "@/lib/admin/format";
import { getDashboard } from "@/lib/admin/queries";
import { cn } from "@/lib/cn";
import { formatTimeAgo } from "@/lib/format";
import { getSession } from "@/lib/session";

// A1 · Dashboard: header (greeting) · 5 KPI cards · chart + "Needs attention" (380) · recent admin actions.
export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-surface" />}>
      <Dashboard />
    </Suspense>
  );
}

const card = "rounded-lg border border-line bg-card p-4 sm:p-6";

async function Dashboard() {
  await connection();
  const now = new Date();
  const [d, session] = await Promise.all([getDashboard(now), getSession()]);
  const firstName = session?.user.name.split(" ")[0] ?? "";

  const attention: { icon: IconName; bg: string; title: string; sub: string; href: string }[] = [];
  if (d.autoHidden > 0) attention.push({ icon: "flag", bg: "bg-danger-soft", title: T.attentionHidden(d.autoHidden), sub: T.attentionHiddenSub, href: "/admin/reports?filter=hidden" });
  if (d.reportedUsers.count > 0)
    attention.push({ icon: "user", bg: "bg-cond-fair-bg", title: T.attentionUsers(d.reportedUsers.count), sub: d.reportedUsers.names.join(", "), href: "/admin/reports?filter=user" });
  if (d.swapCount > 0) attention.push({ icon: "star", bg: "bg-cond-fair-bg", title: T.attentionSwaps(d.swapCount), sub: T.attentionSwapsSub, href: "/admin/reviews?show=flagged" });

  return (
    <>
      <AdminHeader title={T.greeting(kstHour(now), firstName)} subtitle={T.dashIntro(formatLongDay(now))} />

      {/* KPIs: phone 2-up (the open-reports card full width, it's the call to action), tablet 3-up, wide 5-up.
          The reports card is tinted danger with "Review now". */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5">
        <div className="col-span-2 flex flex-col gap-2 rounded-lg bg-danger-soft p-4 text-danger sm:p-6 md:col-span-1">
          <span className="type-label-m">{T.kpiOpenReports}</span>
          {/* Phones: count on the left, "Review now" on the right (one compact row); stacked from md. */}
          <div className="flex items-end justify-between gap-3 md:flex-col md:items-start md:gap-2">
            <div className="flex flex-col gap-1">
              <span className="type-h1 sm:type-display-l">{d.openReports}</span>
              <span className="type-body-s">{T.kpiAutoHidden(d.autoHidden)}</span>
            </div>
            <Link href="/admin/reports" className={buttonStyles({ size: "m", className: "shrink-0 md:mt-1" })}>
              {T.reviewNow}
            </Link>
          </div>
        </div>
        {(Object.keys(T.kpis) as (keyof typeof T.kpis)[]).map((k) => {
          const { value, change } = d.kpis[k];
          return (
            <div key={k} className={cn(card, "flex min-w-0 flex-col gap-1.5")}>
              <span className="type-body-s text-muted">{T.kpis[k]}</span>
              <span className="type-h1 text-ink-strong sm:type-display-l">{value.toLocaleString("en-US")}</span>
              <span className={cn("type-meta", change === null ? "text-muted" : change < 0 ? "text-danger" : "text-brand")}>{T.vsLastWeek(change)}</span>
            </div>
          );
        })}
      </div>

      {/* Chart + "Needs attention": stacked until there's room for both (xl), attention first on phones. */}
      <div className="flex flex-col-reverse gap-4 xl:flex-row xl:items-start">
        <section className={cn(card, "flex min-w-0 flex-1 flex-col gap-5")}>
          <div className="flex items-center justify-between">
            <h2 className="type-h3 text-ink-strong">{T.chartTitle}</h2>
            <span className="type-label-s rounded-pill bg-surface px-2 py-[3px] text-muted">{T.chartChip}</span>
          </div>
          <ListingsChart days={d.days} />
        </section>

        <section className={cn(card, "flex flex-col gap-3.5 xl:w-[380px] xl:shrink-0")}>
          <h2 className="type-h3 text-ink-strong">{T.attentionTitle}</h2>
          {attention.length === 0 && <p className="type-body-s text-muted">{T.allClear}</p>}
          {attention.map((a) => (
            <Link key={a.href} href={a.href} className="-mx-2 flex items-center gap-3 rounded-md p-2 hover:bg-surface">
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full text-ink", a.bg)}>
                <Icon name={a.icon} size={18} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="type-label-m text-ink-strong">{a.title}</span>
                <span className="type-meta truncate text-muted">{a.sub}</span>
              </span>
              <Icon name="chevron-right" size={18} className="text-muted" />
            </Link>
          ))}
        </section>
      </div>

      <section className={cn(card, "flex flex-col gap-3")}>
        <div className="flex items-center justify-between">
          <h2 className="type-h3 text-ink-strong">{T.recentTitle}</h2>
          <Link href="/admin/audit-log" className="type-label-s text-ink-strong hover:underline">
            {T.auditTitle}
          </Link>
        </div>
        {d.recent.length === 0 && <p className="type-body-s text-muted">{T.noActions}</p>}
        {/* One line on wide screens; on phones the sentence wraps and the time goes under it. */}
        {d.recent.map((a) => (
          <div key={a.id} className="flex items-start gap-3 sm:items-center">
            <Icon name="clock" size={18} className="mt-0.5 shrink-0 text-muted sm:mt-0" />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
              <span className="type-body-m min-w-0 break-words text-ink sm:truncate">
                {a.admin.name} {ACTION_LABELS[a.action].verb} “{a.targetLabel}”
              </span>
              <span className="type-meta text-muted sm:shrink-0">
                {a.note ? `${a.note} · ` : ""}
                {formatTimeAgo(a.createdAt, now)} ago
              </span>
            </div>
          </div>
        ))}
      </section>
    </>
  );
}
