import type { Metadata } from "next";
import { NotFoundView } from "@/components/layout/NotFoundView";
import { NOT_FOUND_COPY } from "@/constants/not-found";

// Any URL that matches no route, and notFound() outside the app shell (e.g. /admin for non-admins: a plain 404
// that doesn't reveal the area exists). Next adds noindex and the 404 status.
export const metadata: Metadata = { title: NOT_FOUND_COPY.metaTitle };

export default function NotFound() {
  return <NotFoundView standalone />;
}
