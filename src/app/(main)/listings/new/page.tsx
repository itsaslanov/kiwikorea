import { Suspense } from "react";
import { ListingFormSkeleton } from "@/components/loading/skeletons";
import { LinkKakaoCard } from "@/components/account/LinkKakao";
import { ListingForm, ListingFormMobileHeader } from "@/components/listing/ListingForm";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { LISTING_COPY as T } from "@/constants/listings";
import { canSell } from "@/lib/account/kakao";
import { listingAiEnabled } from "@/lib/listings/ai";
import { mapsEnabled, placeSearchEnabled } from "@/lib/maps/naver";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Sell an item" };
// The AI auto-fill Server Action waits for the vision model; give it more than the default serverless timeout.
export const maxDuration = 60;

// Sell form: Figma M4 (mobile) + D4 (desktop). Login required (proxy redirects early, requireUser checks for real).
export default function NewListingPage() {
  return (
    <>
      <ListingFormMobileHeader title={T.newTitle} />
      {/* D4 page head: padding 48/120/32/120, gap 8, H1 + Body/L muted */}
      <div className="page-container flex flex-col gap-2 lg:pt-12 lg:pb-8">
        <h1 className="type-h1 text-ink-strong max-lg:sr-only">{T.newTitle}</h1>
        <p className="type-body-l hidden text-muted lg:block">{T.newIntro}</p>
      </div>
      <div className="lg:page-container lg:pb-24">
        <Suspense fallback={<ListingFormSkeleton />}>
          <SellGate />
        </Suspense>
      </div>
    </>
  );
}

// Reads the session (per request), so it lives inside <Suspense>.
async function SellGate() {
  const user = await requireUser("/listings/new");
  if (user.status === "suspended") {
    return (
      <div className="px-4 lg:px-0">
        <StatusBanner tone="suspended" title="Your account is suspended" reason="Suspended accounts can't post listings." />
      </div>
    );
  }
  // Selling needs a linked Kakao account (M17 / D16). Linking brings the user straight back here.
  if (!(await canSell(user.id))) {
    return <LinkKakaoCard returnTo="/listings/new" className="mx-auto max-w-[440px] lg:border lg:border-line" />;
  }
  return <ListingForm maps={{ map: mapsEnabled(), search: placeSearchEnabled() }} aiEnabled={listingAiEnabled()} />;
}
