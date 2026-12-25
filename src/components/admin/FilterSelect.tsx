"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Icon } from "@/components/ui/Icon";

// A3 filter "select": padding 8/12, gap 6, card, border, radius 10, Body/S ink + chevron-down.
// A native <select> laid over the label, so it stays keyboard + screen-reader friendly. Changes the URL (?name=value).
export function FilterSelect({ name, label, value, options, defaultValue }: { name: string; label: string; value: string; options: { value: string; label: string }[]; defaultValue: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const current = options.find((o) => o.value === value) ?? options[0];

  return (
    <label className="relative flex shrink-0 items-center gap-1.5 rounded-md border border-line bg-card px-3 py-2.5 text-ink focus-within:border-ink-strong sm:py-2">
      <span className="type-body-s whitespace-nowrap">
        {label}: {current.label}
      </span>
      <Icon name="chevron-down" size={16} />
      <select
        aria-label={label}
        value={current.value}
        onChange={(e) => {
          const next = new URLSearchParams(params);
          if (e.target.value === defaultValue) next.delete(name);
          else next.set(name, e.target.value);
          router.push(`${pathname}${next.size ? `?${next}` : ""}`);
        }}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
