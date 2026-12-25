import { ADMIN_MAIN } from "@/components/admin/AdminShell";
import { feedGridClass } from "@/components/home/grid";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";

// Page-shaped loading placeholders, used as <Suspense> fallbacks while a page's data loads.
// Each one mirrors its page's layout (same paddings / columns) so nothing jumps when the data arrives.

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Listing cards: photo (4:5) + two text lines. */
export function CardGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className={feedGridClass}>
      {range(count).map((i) => (
        // Same frame as ListingCard (photo, then title · price · condition · where/when), so nothing jumps when it loads.
        <div key={i} className="flex flex-col gap-3">
          <Skeleton className="aspect-[4/5] rounded-md" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-3 w-2/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

function RowSkeleton({ thumb = "size-11" }: { thumb?: string }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <Skeleton className={cn("shrink-0 rounded-full", thumb)} />
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="h-3.5 w-3/4" />
      </div>
    </div>
  );
}

function TabsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="flex gap-6 border-b border-line pb-3">
      {range(count).map((i) => (
        <Skeleton key={i} className="h-5 w-16" />
      ))}
    </div>
  );
}

/** Mobile screen header: back button + title. */
function MobileHeaderSkeleton() {
  return (
    <div className="flex h-14 items-center gap-3 px-4 lg:hidden">
      <Skeleton className="size-6 rounded-full" />
      <Skeleton className="h-6 w-28" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------

/** /me/listings (M25 / D22): profile card + tabs + listing rows. */
export function MyListingsSkeleton() {
  return (
    <SkeletonRegion>
      <div className="flex items-center justify-between px-6 pt-3 pb-2 lg:hidden">
        <Skeleton className="h-8 w-16" />
        <Skeleton className="size-6 rounded-full" />
      </div>
      <div className="flex flex-col gap-5 px-6 pt-3 pb-3 lg:page-container lg:flex-row lg:items-start lg:gap-8 lg:pt-10 lg:pb-24">
        <div className="flex flex-col gap-4 lg:w-80 lg:shrink-0 lg:rounded-lg lg:border lg:border-line lg:bg-card lg:p-6">
          <div className="flex items-center gap-3">
            <Skeleton className="size-[60px] shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          </div>
          <Skeleton className="h-16 rounded-md" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-5 lg:rounded-lg lg:border lg:border-line lg:bg-card lg:p-8">
          <Skeleton className="h-7 w-40" />
          <TabsSkeleton />
          <div className="flex flex-col">
            {range(4).map((i) => (
              <div key={i} className="flex items-center gap-3 py-3">
                <Skeleton className="size-[72px] shrink-0 rounded-md" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-4 w-3/5" />
                  <Skeleton className="h-4 w-1/4" />
                  <Skeleton className="h-3.5 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </SkeletonRegion>
  );
}

/** /me/saved (M30 / D28): title + two chips + card grid. */
export function SavedSkeleton() {
  return (
    <SkeletonRegion className="flex flex-col gap-4 px-5 pt-3 pb-8 lg:page-container lg:gap-5 lg:pt-10 lg:pb-24">
      <Skeleton className="h-8 w-24" />
      <div className="flex gap-2">
        <Skeleton className="h-9 w-24 rounded-pill" />
        <Skeleton className="h-9 w-16 rounded-pill" />
      </div>
      <CardGridSkeleton />
    </SkeletonRegion>
  );
}

/** /me/settings (M18 / D17): sidebar + settings card with rows. */
export function SettingsSkeleton() {
  return (
    <SkeletonRegion>
      <MobileHeaderSkeleton />
      <div className="px-6 pt-3 pb-10 lg:page-container lg:flex lg:items-start lg:gap-16 lg:pt-12 lg:pb-24">
        <div className="hidden w-60 shrink-0 flex-col gap-3 lg:flex">
          {range(4).map((i) => (
            <Skeleton key={i} className="h-9 rounded-[10px]" />
          ))}
        </div>
        <div className="flex flex-1 flex-col gap-6 lg:rounded-lg lg:border lg:border-line lg:bg-card lg:p-10">
          <Skeleton className="hidden h-8 w-56 lg:block" />
          <Skeleton className="size-[76px] rounded-full lg:size-[88px]" />
          {range(5).map((i) => (
            <div key={i} className="flex items-center justify-between gap-4 border-b border-line pb-4">
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="h-4 w-2/5" />
              </div>
              <Skeleton className="h-4 w-12" />
            </div>
          ))}
        </div>
      </div>
    </SkeletonRegion>
  );
}

/** /users/[id] (M13 / D12): profile card + tabs + card grid. */
export function SellerProfileSkeleton() {
  return (
    <SkeletonRegion>
      <MobileHeaderSkeleton />
      <div className="flex flex-col gap-6 px-4 pt-2 pb-8 lg:page-container lg:flex-row lg:items-start lg:gap-12 lg:pt-12 lg:pb-24">
        <div className="flex items-center gap-3 lg:w-[360px] lg:shrink-0 lg:flex-col lg:gap-3 lg:rounded-[16px] lg:border lg:border-line lg:bg-card lg:p-6">
          <Skeleton className="size-12 shrink-0 rounded-full lg:size-[72px]" />
          <div className="flex flex-1 flex-col gap-2 lg:w-full lg:items-center">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-4 w-48" />
          </div>
          <Skeleton className="hidden h-11 w-full rounded-md lg:block" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <Skeleton className="hidden h-7 w-48 lg:block" />
          <TabsSkeleton count={2} />
          <CardGridSkeleton count={6} />
        </div>
      </div>
    </SkeletonRegion>
  );
}

/** /listings/[id] (M2 / D2): gallery + seller row, title, price, description. */
export function ListingDetailSkeleton() {
  return (
    <SkeletonRegion>
      <div className="page-container hidden items-center gap-2 py-6 lg:flex">
        <Skeleton className="h-4 w-12" />
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="lg:page-container lg:flex lg:gap-12 lg:pb-16">
        <div className="lg:w-[55%] lg:max-w-[664px] lg:shrink-0">
          <Skeleton className="h-[400px] rounded-none lg:aspect-[664/560] lg:h-auto lg:rounded-[16px]" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-6 px-4 pt-4 pb-8 lg:p-0">
          <div className="flex items-center gap-3">
            <Skeleton className="size-11 shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3.5 w-48" />
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <Skeleton className="h-7 w-4/5" />
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-8 w-32" />
          </div>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
          <Skeleton className="hidden h-[52px] rounded-md lg:block" />
          <Skeleton className="h-[72px] rounded-md" />
        </div>
      </div>
    </SkeletonRegion>
  );
}

/** Sell / edit form (M4 / D4, M28 / D25): photo row + fields. Page head is drawn by the page itself. */
export function ListingFormSkeleton() {
  return (
    <SkeletonRegion className="flex flex-col gap-6 px-4 pt-4 pb-8 lg:max-w-[720px] lg:p-0">
      <div className="flex gap-3">
        {range(3).map((i) => (
          <Skeleton key={i} className="size-20 rounded-md" />
        ))}
      </div>
      {range(5).map((i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="h-3.5 w-20" />
          <Skeleton className={cn("rounded-md", i === 3 ? "h-32" : "h-12")} />
        </div>
      ))}
    </SkeletonRegion>
  );
}

/** Edit page: same as the sell page, plus its own page head (it's inside the page's Suspense). */
export function EditListingSkeleton() {
  return (
    <>
      <MobileHeaderSkeleton />
      <div className="page-container hidden pt-12 pb-8 lg:block">
        <Skeleton className="h-8 w-48" />
      </div>
      <div className="lg:page-container lg:pb-24">
        <ListingFormSkeleton />
      </div>
    </>
  );
}

/** /reviews/new (M5 / D5): deal card + stars + text box. */
export function ReviewFormSkeleton() {
  return (
    <SkeletonRegion>
      <MobileHeaderSkeleton />
      <div className="mx-auto flex w-full max-w-[560px] flex-col gap-6 px-4 pt-2 pb-8 lg:pt-12 lg:pb-24">
        <Skeleton className="hidden h-8 w-56 lg:block" />
        <Skeleton className="h-20 rounded-md" />
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 rounded-md" />
        <Skeleton className="h-[52px] rounded-md" />
      </div>
    </SkeletonRegion>
  );
}

/** Chat list rows (M29 / D3 sidebar). */
export function ChatListSkeleton({ variant = "page" }: { variant?: "page" | "sidebar" }) {
  return (
    <SkeletonRegion className={cn("flex flex-col gap-4", variant === "sidebar" && "px-4 pt-4")}>
      <Skeleton className="h-11 rounded-md" />
      <div className="flex gap-2">
        {range(3).map((i) => (
          <Skeleton key={i} className="h-9 w-20 rounded-pill" />
        ))}
      </div>
      <div className="flex flex-col">
        {range(6).map((i) => (
          <RowSkeleton key={i} />
        ))}
      </div>
    </SkeletonRegion>
  );
}

/** Chat room (M3 / D3 thread): header, listing strip, message bubbles, composer. Full screen on mobile. */
export function ChatRoomSkeleton() {
  return (
    <SkeletonRegion className="fixed inset-0 z-40 flex flex-col bg-bg lg:static lg:z-auto lg:h-full">
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-card px-4">
        <Skeleton className="size-9 shrink-0 rounded-full" />
        <div className="flex flex-1 flex-col gap-1.5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-3 w-20" />
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-3 border-b border-line bg-card px-4 py-3">
        <Skeleton className="size-11 shrink-0 rounded-sm" />
        <div className="flex flex-1 flex-col gap-1.5">
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="h-4 w-20" />
        </div>
      </div>
      <div className="flex flex-1 flex-col justify-end gap-3 overflow-hidden px-4 py-4">
        {["w-2/5", "w-1/2 self-end", "w-1/3", "w-3/5 self-end", "w-1/4 self-end"].map((w, i) => (
          <Skeleton key={i} className={cn("h-10 rounded-lg", w)} />
        ))}
      </div>
      <div className="flex shrink-0 items-center gap-2 border-t border-line bg-card px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <Skeleton className="h-11 flex-1 rounded-pill" />
        <Skeleton className="size-11 shrink-0 rounded-full" />
      </div>
    </SkeletonRegion>
  );
}

/** Content inside the auth card (onboarding, restore account). */
export function AuthCardSkeleton() {
  return (
    <SkeletonRegion className="flex flex-col gap-5">
      <Skeleton className="h-8 w-3/4" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="size-20 rounded-full" />
      <Skeleton className="h-12 rounded-md" />
      <Skeleton className="h-12 rounded-md" />
      <Skeleton className="h-[52px] rounded-md" />
    </SkeletonRegion>
  );
}

/** Admin shell (A1–A7) while the admin check runs: sidebar + header + panel. */
export function AdminShellSkeleton() {
  // Same frame as AdminShell: fixed sidebar on desktop, top bar + tab bar on phones.
  return (
    <SkeletonRegion className="min-h-dvh flex-1 bg-bg lg:pl-[248px]">
      <div className="fixed inset-y-0 left-0 hidden w-[248px] flex-col gap-3 border-r border-line bg-card px-4 py-6 lg:flex">
        <Skeleton className="mb-4 h-8 w-32" />
        {range(6).map((i) => (
          <Skeleton key={i} className="h-10 rounded-md" />
        ))}
      </div>
      <div className="sticky top-0 flex h-14 items-center gap-2 border-b border-line bg-card px-4 lg:hidden">
        <Skeleton className="h-6 w-28" />
      </div>
      <div className={ADMIN_MAIN}>
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-96 rounded-lg" />
      </div>
      <div className="fixed inset-x-0 bottom-0 h-[68px] border-t border-line bg-card lg:hidden" />
    </SkeletonRegion>
  );
}

/** Notifications (M33 page): group label + rows (circle 40 + two lines). */
export function NotificationsSkeleton() {
  return (
    <SkeletonRegion className="flex flex-col gap-4 px-5 pt-2 lg:px-0">
      <Skeleton className="h-3 w-12" />
      {range(6).map((i) => (
        <div key={i} className="flex gap-3 py-3">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-1.5 pt-1">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </SkeletonRegion>
  );
}
