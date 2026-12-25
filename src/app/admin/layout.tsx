import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminShellSkeleton } from "@/components/loading/skeletons";
import { AdminShell } from "@/components/admin/AdminShell";
import { getOpenReportCount } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/session";
import { avatarUrl } from "@/lib/storage";

// Admin area: AdminShell (desktop sidebar / phone top + tab bar) around every admin page.
// Only role = admin, checked on the server; everyone else gets a 404 so the area doesn't reveal itself.
// (Every admin action also re-checks the role on the server.)

// Never in search results (robots.txt also disallows /admin).
export const metadata: Metadata = { robots: { index: false, follow: false } };
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<AdminShellSkeleton />}>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}

async function AdminGate({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin("/admin");
  const openReports = await getOpenReportCount();

  return (
    <AdminShell openReports={openReports} me={{ name: user.name, avatarUrl: avatarUrl(user.image) }}>
      {children}
    </AdminShell>
  );
}
