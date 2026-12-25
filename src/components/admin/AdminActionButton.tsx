"use client";

import { useState, useTransition } from "react";
import { cn } from "@/lib/cn";

type Result = { ok: true } | { ok: false; error: string };

// Small text button for table rows (A3 Hide / Unhide, A6 Hide). `action` is a server action bound on the server.
export function AdminActionButton({ action, label, tone = "muted", confirm }: { action: () => Promise<Result>; label: string; tone?: "muted" | "danger"; confirm?: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");

  return (
    <button
      type="button"
      disabled={pending}
      title={error || undefined}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        setError("");
        start(async () => {
          const res = await action();
          if (!res.ok) setError(res.error);
        });
      }}
      className={cn(
        // Phones/tablets: a 40px-high tap target; desktop keeps the compact table button.
        "type-label-m relative z-10 justify-self-end rounded-sm px-3 py-1 hover:bg-surface disabled:opacity-50 max-lg:min-h-10 lg:px-2",
        error ? "text-danger underline" : tone === "danger" ? "text-danger" : "text-muted hover:text-ink",
      )}
    >
      {label}
    </button>
  );
}
