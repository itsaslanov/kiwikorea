import { Suspense } from "react";
import { HomeFeed, HomeFeedSkeleton } from "@/components/home/HomeFeed";
import { MobileHomeHeader } from "@/components/home/MobileHomeHeader";
import { HOME_COPY } from "@/constants/copy";

// Home: Figma M1 (mobile) + D1 (desktop), without the text hero: the feed starts right under the header.
// The header parts are static; the feed depends on URL filters, so it streams in behind <Suspense>.
export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <MobileHomeHeader />
      {/* No visible title; the page still has one <h1> for screen readers and search engines. */}
      <h1 className="sr-only">{HOME_COPY.headline}</h1>
      <div className="lg:pt-10">
        <Suspense fallback={<HomeFeedSkeleton />}>
          <HomeFeed searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
