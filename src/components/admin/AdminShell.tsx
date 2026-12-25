import { AdminTabBar, AdminTopBar } from "./AdminMobileNav";
import { AdminSidebar } from "./AdminSidebar";

// Admin app shell. Desktop (lg+): fixed 248px sidebar, content offset by the same width (Figma: main padding
// 32/40/48/40, gap 24). Phone: sticky top bar, bottom tab bar, content padded to clear it (56 + safe area).
// The page scrolls the document (not an inner box), so mobile browser bars collapse and pull-to-refresh works.
type Me = { name: string; avatarUrl: string | null };

/** Content padding, shared with the loading skeleton so nothing jumps when the page streams in. */
export const ADMIN_MAIN =
  "flex min-w-0 flex-col gap-5 px-4 pt-5 pb-[calc(88px+env(safe-area-inset-bottom))] sm:px-6 lg:gap-6 lg:px-10 lg:pt-8 lg:pb-12";

export function AdminShell({ openReports, me, children }: { openReports: number; me: Me; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh flex-1 bg-bg lg:pl-[248px]">
      <AdminSidebar openReports={openReports} me={me} />
      <AdminTopBar me={me} />
      <main className={ADMIN_MAIN}>{children}</main>
      <AdminTabBar openReports={openReports} />
    </div>
  );
}
