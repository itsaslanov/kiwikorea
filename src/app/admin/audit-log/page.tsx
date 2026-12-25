import Link from "next/link";
import { moderationReason } from "@/constants/moderation";
import { Suspense } from "react";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { DESKTOP_TABLE, EMPTY, MOBILE_LIST, MOBILE_ROW } from "@/components/admin/layout";
import { Badge } from "@/components/ui/Badge";
import { ACTION_LABELS, ADMIN_COPY as T } from "@/constants/admin";
import { formatAdminTime } from "@/lib/admin/format";
import { getAuditLog } from "@/lib/admin/queries";
import { cn } from "@/lib/cn";

// A7 · Audit log: Time 140 · Admin 120 · Action 170 · Target 200 · Note (fill) on desktop, row list on phones.
// Newest first.
const COLS = "grid grid-cols-[140px_120px_170px_200px_minmax(0,1fr)] items-center gap-4 px-5 py-3";

export default function AuditLogPage() {
  return (
    <>
      <AdminHeader title={T.auditTitle} subtitle={T.auditIntro} />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-surface" />}>
        <AuditLog />
      </Suspense>
    </>
  );
}

async function AuditLog() {
  const rows = await getAuditLog();
  const hrefOf = (r: (typeof rows)[number]) => (r.targetType === "user" ? `/admin/users/${r.targetId}` : r.targetType === "listing" ? `/listings/${r.targetId}` : null);
  const noteOf = (r: (typeof rows)[number]) => (
    <>
      {r.reason && <span className="type-label-s text-ink-strong">{moderationReason(r.reason)?.label ?? r.reason}. </span>}
      {r.note || (r.reason ? "" : "—")}
    </>
  );

  return (
    <>
      {/* Phones: one entry per row: what happened + when, who → what, then the reason / note. */}
      <ul className={MOBILE_LIST}>
        {rows.length === 0 && <li className={EMPTY}>{T.noActions}</li>}
        {rows.map((r) => {
          const a = ACTION_LABELS[r.action];
          const href = hrefOf(r);
          return (
            <li key={r.id} className={cn(MOBILE_ROW, "flex-col gap-1.5")}>
              <div className="flex items-center gap-2">
                <Badge tone={a.tone}>{a.label}</Badge>
                <span className="flex-1" />
                <span className="type-meta text-muted">{formatAdminTime(r.createdAt)}</span>
              </div>
              <span className="type-body-s break-words text-ink">
                <span className="type-label-m text-ink-strong">{r.admin.name}</span>
                {" → "}
                {href ? (
                  <Link href={href} className="text-ink-strong underline-offset-2 hover:underline">
                    {r.targetLabel}
                  </Link>
                ) : (
                  <span className="text-ink-strong">{r.targetLabel}</span>
                )}
              </span>
              {(r.reason || r.note) && <p className="type-body-s break-words text-ink">{noteOf(r)}</p>}
            </li>
          );
        })}
      </ul>
      <AuditTable rows={rows} hrefOf={hrefOf} noteOf={noteOf} />
    </>
  );
}

function AuditTable({
  rows,
  hrefOf,
  noteOf,
}: {
  rows: Awaited<ReturnType<typeof getAuditLog>>;
  hrefOf: (r: Awaited<ReturnType<typeof getAuditLog>>[number]) => string | null;
  noteOf: (r: Awaited<ReturnType<typeof getAuditLog>>[number]) => React.ReactNode;
}) {
  return (
    <div className={DESKTOP_TABLE}>
      <div className="min-w-[900px]">
        <div className={cn(COLS, "type-meta bg-surface text-muted")}>
          <span>{T.auditCols.time}</span>
          <span>{T.auditCols.admin}</span>
          <span>{T.auditCols.action}</span>
          <span>{T.auditCols.target}</span>
          <span>{T.auditCols.note}</span>
        </div>
        {rows.length === 0 && <p className={EMPTY}>{T.noActions}</p>}
        {rows.map((r) => {
          const a = ACTION_LABELS[r.action];
          const href = hrefOf(r);
          return (
            <div key={r.id} className={cn(COLS, "border-t border-line")}>
              <span className="type-body-s text-muted">{formatAdminTime(r.createdAt)}</span>
              <span className="type-label-m truncate text-ink-strong">{r.admin.name}</span>
              <span>
                <Badge tone={a.tone}>{a.label}</Badge>
              </span>
              {href ? (
                <Link href={href} className="type-body-s truncate text-ink-strong hover:underline">
                  {r.targetLabel}
                </Link>
              ) : (
                <span className="type-body-s truncate text-ink-strong">{r.targetLabel}</span>
              )}
              <span className="type-body-s text-ink">{noteOf(r)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
