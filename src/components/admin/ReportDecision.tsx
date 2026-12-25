"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { ADMIN_COPY as T } from "@/constants/admin";
import { cn } from "@/lib/cn";
import { decideReports } from "@/lib/admin/actions";
import type { ModerationReason } from "@/constants/moderation";
import { ReasonPicker } from "./ReasonPicker";

type Decision = "dismiss" | "warn" | "suspend" | "ban" | "hide";

// A2 detail footer: internal note + Dismiss · Warn · Suspend 7 days · Ban user · Hide / Keep hidden.
// Every button closes all open reports on this target and writes the audit log (server side).
export function ReportDecision({ type, targetId, hidden, isSelf, backHref }: { type: "listing" | "user"; targetId: string; hidden: boolean; isSelf: boolean; backHref: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [reason, setReason] = useState<ModerationReason | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const act = (decision: Decision) => {
    if (decision === "ban" && !window.confirm(T.confirmBan)) return;
    setError("");
    start(async () => {
      const res = await decideReports({ type, targetId, decision, note, reason });
      if (!res.ok) return setError(res.error);
      router.replace(backHref);
    });
  };

  return (
    <>
      {!isSelf && <ReasonPicker value={reason} onChange={setReason} disabled={pending} />}
      <div className="flex flex-col gap-2">
        <label htmlFor="admin-note" className="type-label-s text-ink-strong">
          {T.internalNote}
        </label>
        <textarea
          id="admin-note"
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
          placeholder={T.internalHint}
          className="type-body-s h-[72px] resize-none rounded-md border border-line bg-card px-3.5 py-3 text-ink-strong outline-none placeholder:text-muted focus:border-ink-strong"
        />
      </div>

      {error && <p className="type-body-s text-danger">{error}</p>}

      {/* Phones: a 2-column grid of full-width buttons (easy thumb targets), the primary action full width, and Ban
          on its own line, set apart from the rest. sm+: one row, Ban pushed right next to the primary action. */}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
        <Button variant="secondary" size="m" disabled={pending} onClick={() => act("dismiss")} className="max-sm:w-full">
          {T.dismiss}
        </Button>
        {!isSelf && (
          <>
            <Button variant="secondary" size="m" disabled={pending} onClick={() => act("warn")} className="max-sm:w-full">
              {type === "listing" ? T.warnSeller : T.warn}
            </Button>
            <Button variant="secondary" size="m" disabled={pending} onClick={() => act("suspend")} className={cn("max-sm:w-full", type !== "listing" && "max-sm:col-span-2")}>
              {T.suspend}
            </Button>
            <span className="hidden flex-1 sm:block" />
            <button
              type="button"
              disabled={pending}
              onClick={() => act("ban")}
              className="type-label-m col-span-2 py-2 text-danger hover:underline disabled:opacity-50 max-sm:order-last sm:px-2 sm:py-0"
            >
              {T.ban}
            </button>
          </>
        )}
        {type === "listing" && (
          <Button size="m" disabled={pending} onClick={() => act("hide")} className="max-sm:w-full">
            {hidden ? T.keepHidden : T.hideListing}
          </Button>
        )}
      </div>
    </>
  );
}
