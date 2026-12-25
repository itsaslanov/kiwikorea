import { Suspense } from "react";
import { CookieNotice } from "@/components/layout/CookieNotice";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { TabBar, TabBarView } from "@/components/layout/TabBar";
import { TestModeBanner } from "@/components/layout/TestModeBanner";
import { TopNav } from "@/components/layout/TopNav";
import { LiveAccountStatus } from "@/components/realtime/LiveAccountStatus";

// Main app shell. Desktop (lg+): TopNav + footer. Mobile: fixed bottom TabBar
// (84px, so content gets matching bottom padding); each mobile screen draws its own app bar.
export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TestModeBanner />
      <TopNav />
      <main className="flex-1 pb-[104px] lg:pb-0">{children}</main>
      <SiteFooter />
      {/* TabBar reads the URL (usePathname), which Next 16 requires inside Suspense. */}
      <Suspense fallback={<TabBarView />}>
        <TabBar />
      </Suspense>
      <CookieNotice aboveTabBar />
      {/* Live account status (realtime); renders nothing until an admin changes it. */}
      <LiveAccountStatus />
    </>
  );
}
