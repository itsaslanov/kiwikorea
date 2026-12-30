import { CookieNotice } from "@/components/layout/CookieNotice";

// Auth screens (sign in, code, onboarding): no app navbar.
// Mobile (M14/M15): white full screen. Desktop (D13/D14): bg colour; each page uses <AuthShell>
// for the slim top nav + centered card.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="flex flex-1 flex-col bg-card lg:bg-bg">{children}</main>
      <CookieNotice />
    </>
  );
}
