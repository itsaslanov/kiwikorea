"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { LIVE_MODERATION_COPY as T } from "@/constants/moderation";
import { useUserEvents } from "@/hooks/useRealtime";
import type { AccountStatus } from "@/lib/realtime/protocol";

// An admin warned, suspended or reinstated me: say so right away, wherever I am, and refresh the page's server
// data so gated screens (chat composer, sell form) follow the new status without a reload.
// Mounted once in the app shell; it also keeps my private channel open while I browse.
const TONE = { warned: "warning", suspended: "suspended", active: "info" } as const;

export function LiveAccountStatus() {
  const router = useRouter();
  const [status, setStatus] = useState<AccountStatus | null>(null);

  useUserEvents((event) => {
    if (event.type !== "moderation") return;
    setStatus(event.status);
    router.refresh();
  });

  if (!status) return null;
  const copy = T[status];
  return (
    <div className="page-container pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center">
      <StatusBanner
        tone={TONE[status]}
        title={copy.title}
        reason={copy.reason}
        action={{ label: T.details, href: "/me/settings" }}
        className="pointer-events-auto w-full max-w-[480px] border border-line"
      >
        <button type="button" onClick={() => setStatus(null)} className="type-label-m self-start text-muted hover:underline">
          {T.dismiss}
        </button>
      </StatusBanner>
    </div>
  );
}
