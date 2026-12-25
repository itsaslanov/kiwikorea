"use client";

import { useEffect } from "react";
import { recordListingView } from "@/lib/listings/view-actions";

// Reports one view after the listing page has loaded in a real browser (not on prefetch or server render).
// The server de-duplicates (once per person per day), so a remount or React's dev double-run is harmless.
export function ViewCounter({ listingId }: { listingId: string }) {
  useEffect(() => {
    recordListingView(listingId).catch(() => {});
  }, [listingId]);
  return null;
}
