import { SetupNotice } from "@/components/SetupNotice";
import { Sidebar, TabBar } from "@/components/dashboard/DashNav";
import { pageUrl } from "@/lib/brand";
import { getPlan, PLAN_NAME } from "@/lib/plan-limits";
import { requirePage } from "@/lib/session";
import { hasSupabase } from "@/lib/supabase/server";

export const metadata = { title: "Dashboard" };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  if (!hasSupabase()) return <SetupNotice />;
  const { page, supabase, user } = await requirePage();
  const url = pageUrl(page.username);
  const plan = await getPlan(supabase, user.id);
  // clients who tapped "I have paid this" and are still waiting to be recorded
  const { count } = await supabase.from("invoices").select("id", { count: "exact", head: true })
    .eq("status", "sent").not("client_says_paid_at", "is", null);
  const counts = { "/dashboard/invoices": count ?? 0 };
  const navUser = { name: page.display_name || page.username, avatar: page.avatar_url, accent: page.theme.accent, plan: PLAN_NAME[plan] };
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[236px_1fr]">
      <Sidebar pageUrl={url} display={url.replace(/^https?:\/\//, "")} user={navUser} counts={counts} />
      <main className="min-w-0 px-5 pb-28 pt-8 md:px-10 md:pb-12 md:pt-11">{children}</main>
      <TabBar counts={counts} />
    </div>
  );
}
