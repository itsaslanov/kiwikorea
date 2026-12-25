"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { buttonStyles } from "@/components/ui/Button";
import { chipStyles } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { BUDGET_COPY as T } from "@/constants/copy";
import { BUDGET } from "@/constants/feed";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/format";
import { budgetFilters, feedHref, parseBudgetInput, type FeedFilters } from "@/lib/listings/filters";
import { BudgetSheet } from "./BudgetSheet";

// "Shop by budget" (home): "I have ₩100,000, what can I get?" One tap on an amount shows every item priced at or
// under it, most for the money first; it combines with category, area and condition, and lives in the URL (?max=),
// so Back undoes it and the link can be shared. The same filter as the desktop sidebar's "Max ₩".
// Presets are plain links (work before JS loads); only "Other amount" needs state.
// Phones: one row that scrolls sideways, above the category chips. Desktop: on top of the results.

const label = (amount: number) => (amount === 0 ? T.free : formatPrice(amount));

/** Phones get a 40px-tall chip (a comfortable thumb target) that snaps while the row scrolls; desktop keeps 36px. */
const chip = (selected: boolean) => chipStyles({ selected, variant: "filter", className: "snap-start max-lg:min-h-10" });

/** "Other amount" opens a bottom sheet on phones and the inline field on desktop (same breakpoint as the layout). */
const isDesktop = () => window.matchMedia("(min-width: 1024px)").matches;

export function BudgetBar({ filters, className }: { filters: FeedFilters; className?: string }) {
  const router = useRouter();
  const inputId = useId();
  const [editing, setEditing] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [error, setError] = useState(false);
  const budget = filters.maxPrice;
  const isPreset = budget !== undefined && (BUDGET.presets as readonly number[]).includes(budget);
  const clearHref = feedHref(budgetFilters(filters, undefined));
  const row = useRef<HTMLDivElement>(null);

  // Phones: the row scrolls sideways, so after picking (or typing) a budget, bring the active chip into view;
  // otherwise a custom amount's chip can sit off-screen where the row was scrolled to "Other amount".
  useEffect(() => {
    if (budget === undefined) return;
    row.current?.querySelector<HTMLElement>("[data-active]")?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [budget]);

  const apply = (amount: number | undefined) => {
    setEditing(false);
    setSheetOpen(false);
    router.push(feedHref(budgetFilters(filters, amount)), { scroll: false });
  };

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const amount = parseBudgetInput(String(new FormData(e.currentTarget).get("budget") ?? ""));
    if (amount === null) return setError(true);
    setError(false);
    apply(amount);
  }

  return (
    <section aria-labelledby={`${inputId}-title`} className={cn("flex flex-col gap-2.5", className)}>
      <div className="flex items-baseline gap-2">
        <h2 id={`${inputId}-title`} className="type-label-m text-ink-strong">
          {T.title}
        </h2>
        <p className="type-meta hidden text-muted sm:block">{T.hint}</p>
      </div>

      <div
        ref={row}
        className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 md:-mx-6 md:scroll-px-6 md:px-6 lg:mx-0 lg:snap-none lg:flex-wrap lg:px-0"
      >
        {/* A custom budget shows as its own selected chip, first, with ✕ to clear. */}
        {budget !== undefined && !isPreset && (
          <Link data-active href={clearHref} scroll={false} aria-label={`${T.upTo(label(budget))}. ${T.clear}`} className={chip(true)}>
            {T.upTo(label(budget))}
            <Icon name="x" size={16} />
          </Link>
        )}
        {BUDGET.presets.map((amount) => {
          const selected = budget === amount;
          // Tapping the selected chip again clears it (a toggle, like filter chips everywhere).
          const href = selected ? clearHref : feedHref(budgetFilters(filters, amount));
          return (
            <Link
              key={amount}
              href={href}
              scroll={false}
              data-active={selected || undefined}
              aria-current={selected ? "true" : undefined}
              aria-label={selected ? `${label(amount)}. ${T.clear}` : undefined}
              className={chip(selected)}
            >
              {label(amount)}
              {selected && <Icon name="x" size={16} />}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => {
            setError(false);
            if (isDesktop()) setEditing((v) => !v);
            else setSheetOpen(true);
          }}
          aria-expanded={editing || sheetOpen}
          aria-controls={editing ? inputId : undefined}
          className={chip(editing || sheetOpen)}
        >
          <Icon name="pencil" size={16} />
          {T.custom}
        </button>
      </div>

      {/* Phones: the "Other amount" sheet (desktop uses the inline field below). */}
      <BudgetSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        initial={budget !== undefined && !isPreset ? budget : undefined}
        onApply={(amount) => apply(amount)}
        onClear={budget !== undefined ? () => apply(undefined) : undefined}
      />

      {editing && (
        <form id={inputId} onSubmit={submit} noValidate className="flex flex-col gap-1.5">
          <div className="flex gap-2">
            <label
              className={cn(
                "flex h-11 min-w-0 flex-1 items-center gap-1.5 rounded-sm border bg-card px-3 focus-within:border-ink-strong sm:max-w-60",
                error ? "border-danger" : "border-line",
              )}
            >
              <span aria-hidden className="type-label-m text-muted">
                ₩
              </span>
              <input
                name="budget"
                // Text + numeric keypad: lets people type "75,000" and keeps the browser's number spinner away.
                type="text"
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                defaultValue={budget !== undefined && !isPreset ? String(budget) : ""}
                placeholder={T.customPlaceholder}
                aria-label={T.customLabel}
                aria-invalid={error || undefined}
                aria-describedby={error ? `${inputId}-error` : undefined}
                className="type-body-m min-w-0 flex-1 bg-transparent text-ink-strong outline-none placeholder:text-muted"
              />
            </label>
            <button type="submit" className={buttonStyles({ size: "m", className: "shrink-0" })}>
              {T.show}
            </button>
          </div>
          {error && (
            <p id={`${inputId}-error`} role="alert" className="type-body-s text-danger">
              {T.invalid}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
