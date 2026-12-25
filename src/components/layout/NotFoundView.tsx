import Link from "next/link";
import { buttonStyles } from "@/components/ui/Button";
import { BrandIcon } from "@/components/ui/BrandIcon";
import { chipStyles } from "@/components/ui/Chip";
import { siteConfig } from "@/config/site";
import { CATEGORIES } from "@/constants/categories";
import { NOT_FOUND_COPY as T } from "@/constants/not-found";
import { feedHref } from "@/lib/listings/filters";
import { Wordmark } from "./Wordmark";

// 404. "4 · kiwi · 4" (the brand icon as the zero), a plain explanation, a way home, a way to search, and category
// chips so a dead link still leads somewhere to shop. Server-only (the root 404 ships with every page: no client JS).
// - standalone: an unknown URL outside any section. Full screen with its own logo bar (no app shell around it).
// - inside the app shell ((main)/not-found): a sold/removed listing, a missing profile… header and footer stay.
export function NotFoundView({ standalone = false }: { standalone?: boolean }) {
  const content = (
    <section aria-labelledby="not-found-title" className="flex w-full max-w-xl flex-col items-center gap-6 text-center">
      <p className="flex items-center gap-2 text-ink-strong sm:gap-3">
        <span className="sr-only">{T.code}</span>
        <span aria-hidden className="type-display-xl">4</span>
        <BrandIcon size={52} className="motion-safe:transition-transform motion-safe:duration-500 motion-safe:hover:rotate-[24deg]" />
        <span aria-hidden className="type-display-xl">4</span>
      </p>

      <div className="flex flex-col gap-2">
        <h1 id="not-found-title" className="type-h2 text-balance text-ink-strong sm:type-h1">
          {T.title}
        </h1>
        <p className="type-body-m mx-auto max-w-md text-balance text-muted">{T.body}</p>
      </div>

      {/* Phones: full-width, stacked (thumb-friendly). sm+: side by side. */}
      <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
        <Link href="/" className={buttonStyles({ size: "l", className: "sm:min-w-40" })}>
          {T.home}
        </Link>
        <Link href="/search" className={buttonStyles({ type: "secondary", size: "l", className: "sm:min-w-40" })}>
          {T.search}
        </Link>
      </div>

      <nav aria-label={T.browse} className="flex flex-col items-center gap-3 pt-2">
        <p className="type-label-s text-muted">{T.browse}</p>
        <ul className="flex flex-wrap justify-center gap-2">
          {CATEGORIES.map((c) => (
            <li key={c.slug}>
              <Link href={feedHref({ category: c.slug, conditions: [], sort: "newest" })} className={chipStyles()}>
                {c.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );

  if (!standalone) return <div className="page-container flex justify-center py-16 lg:py-24">{content}</div>;

  const email = siteConfig.legal.contactEmail;
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-bg">
      <header className="page-container flex h-16 items-center">
        <Wordmark />
      </header>
      <main className="page-container flex flex-1 items-center justify-center py-12">{content}</main>
      {email && (
        <footer className="page-container type-body-s flex justify-center gap-1 pt-4 pb-[max(24px,env(safe-area-inset-bottom))] text-muted">
          {T.contact}
          <a href={`mailto:${email}?subject=${encodeURIComponent(T.contactSubject)}`} className="text-ink-strong underline-offset-2 hover:underline">
            {T.contactLink}
          </a>
        </footer>
      )}
    </div>
  );
}
