import Form from "next/form";
import { Icon } from "@/components/ui/Icon";
import { ADMIN_COPY } from "@/constants/admin";

// Figma A1–A7 header: title (H1) + subtitle (Body/M muted), search 300×40 on the right.
// Phones: title (H2) and subtitle on top, the search full width below (44 high, a comfortable tap target).
// The search box looks people up by name or email (A4 Users).
export function AdminHeader({ title, subtitle, q }: { title: string; subtitle?: React.ReactNode; q?: string }) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h1 className="type-h2 truncate text-ink-strong lg:type-h1">{title}</h1>
        {subtitle && <p className="type-body-s text-muted sm:type-body-m">{subtitle}</p>}
      </div>
      <Form
        action="/admin/users"
        role="search"
        className="flex h-11 w-full shrink-0 items-center gap-2 rounded-md border border-line bg-card px-3.5 text-muted focus-within:border-ink-strong sm:h-10 sm:w-[300px]"
      >
        <Icon name="search" size={18} />
        <input
          name="q"
          type="search"
          enterKeyHint="search"
          defaultValue={q}
          aria-label={ADMIN_COPY.search}
          placeholder={ADMIN_COPY.search}
          className="type-body-s min-w-0 flex-1 bg-transparent text-ink-strong outline-none placeholder:text-muted"
        />
      </Form>
    </header>
  );
}
