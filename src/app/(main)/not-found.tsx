import { NotFoundView } from "@/components/layout/NotFoundView";

// notFound() inside the app shell (a sold or removed listing, a missing profile, a chat that isn't yours…):
// the 404 keeps the header, footer and tab bar, so people can carry on browsing.
export default function MainNotFound() {
  return <NotFoundView />;
}
