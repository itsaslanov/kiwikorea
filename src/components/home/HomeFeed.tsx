import Link from "next/link";
import { connection } from "next/server";
import { BUDGET_COPY, HOME_COPY } from "@/constants/copy";
import { formatPrice } from "@/lib/format";
import { BudgetBar } from "./BudgetBar";
import { getFeedPage } from "@/lib/listings/feed";
import { getSession } from "@/lib/session";
import { feedQuery, parseFeedFilters } from "@/lib/listings/filters";
import { LocationButton } from "@/components/search/LocationButton";
import { CategoryChips } from "./CategoryChips";
import { FeedList } from "./FeedList";
import { CardGridSkeleton } from "@/components/loading/skeletons";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { FilterSidebar } from "./FilterSidebar";
import { SortMenu } from "./SortMenu";

// The part of the home page that depends on the URL (filters), so it renders inside <Suspense>.
// Mobile (M1): category chips + "Recently added" (H3) + "See all".
// Desktop (D1): 240 sidebar + gap 48 + results (H2 + sort, grid, load more).
export async function HomeFeed({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseFeedFilters(await searchParams);
  // Per-request render: cards show "2h ago" (current time) and fresh database rows.
  // Cache Components needs connection() before new Date(); we're inside <Suspense>.
  await connection();
  const session = await getSession();
  const { items, nextCursor } = await getFeedPage(filters, null, new Date(), session?.user.id);
  const query = feedQuery(filters);
  // With a budget the list is "what you can get", sorted by price, not "Recently added".
  const budget = filters.maxPrice;
  const title = budget === undefined ? HOME_COPY.sectionTitle : budget === 0 ? BUDGET_COPY.freeTitle : BUDGET_COPY.upTo(formatPrice(budget));
  const emptyText = budget === undefined ? HOME_COPY.empty : budget === 0 ? BUDGET_COPY.emptyFree : BUDGET_COPY.empty(formatPrice(budget));

  return (
    <div className="lg:page-container lg:flex lg:gap-12 lg:pb-24">
      <aside className="hidden w-60 shrink-0 lg:block">
        <FilterSidebar filters={filters} loggedIn={!!session} />
      </aside>

      <div className="min-w-0 flex-1">
        {/* M1 "location" row (pin + area + chevron), right under the search field. Mobile only. */}
        <div className="flex px-4 pt-4 lg:hidden">
          <LocationButton filters={filters} variant="row" loggedIn={!!session} />
        </div>
        {/* "Shop by budget": above the category chips on phones, on top of the results on desktop. */}
        <BudgetBar filters={filters} className="px-4 pt-5 md:px-6 lg:px-0 lg:pt-0 lg:pb-8" />
        <CategoryChips filters={filters} />

        <section className="flex flex-col gap-4 px-4 pt-8 md:px-6 lg:gap-6 lg:p-0">
          <div className="flex items-baseline justify-between lg:items-center">
            <h2 className="type-h3 text-ink-strong lg:type-h2">{title}</h2>
            <Link href="/search" className="type-label-s text-muted lg:hidden">
              {HOME_COPY.seeAll}
            </Link>
            <div className="hidden lg:block">
              <SortMenu filters={filters} />
            </div>
          </div>

          {/* key: start a fresh list whenever the filters change */}
          <FeedList key={query} initialItems={items} initialCursor={nextCursor} query={query} emptyText={emptyText} />
        </section>
      </div>
    </div>
  );
}

/** Shown while HomeFeed loads: same grid with empty card shapes. */
export function HomeFeedSkeleton() {
  return (
    <SkeletonRegion className="lg:page-container lg:flex lg:gap-12 lg:pb-24">
      <div className="hidden w-60 shrink-0 flex-col gap-4 lg:flex">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-5 w-3/4" />
        ))}
      </div>
      <div className="flex-1 px-4 pt-8 md:px-6 lg:p-0">
        <CardGridSkeleton />
      </div>
    </SkeletonRegion>
  );
}
