"use server";

import { headers } from "next/headers";
import { getSession } from "@/lib/session";
import { countListingView, isBotUserAgent } from "./views";

// Called once by the listing page after it has really loaded in a browser (ViewCounter), so link prefetches,
// crawlers that don't run JavaScript and server renders never count as views. Fire and forget: it returns
// nothing and never throws into the page.

/** The visitor's IP from the headers Vercel sets itself (the same order as Better Auth in src/lib/auth.ts). */
function clientIp(h: Headers) {
  for (const name of ["x-vercel-forwarded-for", "x-real-ip", "x-forwarded-for"]) {
    const first = h.get(name)?.split(",")[0]?.trim();
    if (first) return first;
  }
  return null;
}

export async function recordListingView(listingId: unknown): Promise<void> {
  if (typeof listingId !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(listingId)) return;
  try {
    const h = await headers();
    if (isBotUserAgent(h.get("user-agent"))) return;
    const session = await getSession();
    const ip = clientIp(h);
    const viewer = session ? { userId: session.user.id } : ip ? { ip } : null;
    if (!viewer) return;
    await countListingView(listingId, viewer);
  } catch (e) {
    console.error("[views] recording a view failed", e); // a view is a nice-to-have, never an error for the visitor
  }
}
