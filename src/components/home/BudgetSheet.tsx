"use client";

import { useState } from "react";
import { buttonStyles } from "@/components/ui/Button";
import { chipStyles } from "@/components/ui/Chip";
import { BottomSheet } from "@/components/ui/Dialog";
import { BUDGET_COPY as T } from "@/constants/copy";
import { BUDGET } from "@/constants/feed";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/format";
import { addToBudgetDraft, formatBudgetDraft, parseBudgetInput } from "@/lib/listings/filters";

// Phone "Other amount" for Shop by budget: a bottom sheet instead of a cramped inline field (the keyboard would
// shove it around). Big amount that formats as you type (130000 → 130,000), quick-add chips so an amount can be
// built with taps, one full-width "Show items" in the thumb zone (Enter on the keypad does the same), and
// "Clear budget" when one is set. Desktop keeps BudgetBar's inline field.
export function BudgetSheet({
  open,
  onClose,
  initial,
  onApply,
  onClear,
}: {
  open: boolean;
  onClose: () => void;
  /** The current custom budget, to edit it (empty for a fresh one). */
  initial: number | undefined;
  onApply: (amount: number) => void;
  /** Shown when a budget is set. */
  onClear?: () => void;
}) {
  // Remount per opening (key below), so each opening starts from the current budget.
  return (
    <BottomSheet open={open} onClose={onClose} title={T.sheetTitle} className="lg:hidden">
      {open && <SheetForm key={String(initial)} initial={initial} onApply={onApply} onClear={onClear} />}
    </BottomSheet>
  );
}

function SheetForm({ initial, onApply, onClear }: { initial: number | undefined; onApply: (amount: number) => void; onClear?: () => void }) {
  const [draft, setDraft] = useState(initial !== undefined ? formatBudgetDraft(String(initial)) : "");
  const [error, setError] = useState(false);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const amount = parseBudgetInput(draft);
    if (amount === null) return setError(true);
    onApply(amount);
  }

  return (
    <form onSubmit={submit} noValidate className="-mt-1 flex flex-col gap-4">
      <p className="type-body-s text-muted">{T.sheetHint}</p>

      {/* 24px text: easy to read, and over 16px so iOS doesn't zoom the page on focus. */}
      <label className={cn("flex h-16 items-center gap-2 rounded-md border bg-bg px-4 focus-within:border-ink-strong", error ? "border-danger" : "border-line")}>
        <span aria-hidden className="type-h2 text-muted">
          ₩
        </span>
        <input
          value={draft}
          onChange={(e) => {
            setDraft(formatBudgetDraft(e.target.value));
            setError(false);
          }}
          type="text"
          inputMode="numeric"
          enterKeyHint="search"
          autoComplete="off"
          autoFocus
          placeholder="0"
          aria-label={T.customLabel}
          aria-invalid={error || undefined}
          className="type-h2 min-w-0 flex-1 bg-transparent text-ink-strong tabular-nums outline-none placeholder:text-muted"
        />
      </label>

      <div role="group" aria-label={T.quickAddLabel} className="grid grid-cols-3 gap-2">
        {BUDGET.quickAdd.map((add) => (
          <button
            key={add}
            type="button"
            onClick={() => {
              setDraft((d) => addToBudgetDraft(d, add));
              setError(false);
            }}
            className={chipStyles({ variant: "filter", className: "h-11 w-full" })}
          >
            {T.quickAdd(formatPrice(add))}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="type-body-s text-danger">
          {T.invalid}
        </p>
      )}

      <button type="submit" className={buttonStyles({ fullWidth: true })}>
        {T.show}
      </button>
      {onClear && (
        <button type="button" onClick={onClear} className="type-label-m -mt-1 self-center py-2 text-muted hover:text-ink">
          {T.clear}
        </button>
      )}
    </form>
  );
}
