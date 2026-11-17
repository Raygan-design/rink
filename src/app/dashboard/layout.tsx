import { SetupNotice } from "@/components/SetupNotice";
import { Sidebar, TabBar } from "@/components/dashboard/DashNav";
import { pageUrl } from "@/lib/brand";
import { requirePage } from "@/lib/session";
import { hasSupabase } from "@/lib/supabase/server";

export const metadata = { title: "Dashboard" };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  if (!hasSupabase()) return <SetupNotice />;
  const { page } = await requirePage();
  const url = pageUrl(page.username);
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[240px_1fr]">
      <Sidebar pageUrl={url} display={url.replace(/^https?:\/\//, "")} />
      <main className="min-w-0 px-5 pb-28 pt-8 md:px-10 md:pb-12 md:pt-11">{children}</main>
      <TabBar />
    </div>
  );
}
