import { SetupNotice } from "@/components/SetupNotice";
import { DashShell } from "@/components/dashboard/DashShell";
import { TimeZoneCookie } from "@/components/dashboard/TimeZoneCookie";
import { viewerTimeZone } from "@/lib/stats-load";
import { pageUrl } from "@/lib/brand";
import { getPlan, PLAN_NAME } from "@/lib/plan-limits";
import { requirePage } from "@/lib/session";
import { hasSupabase } from "@/lib/supabase/server";

export const metadata = { title: "Dashboard" };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  if (!hasSupabase()) return <SetupNotice />;
  const { page, supabase, user } = await requirePage();
  const url = pageUrl(page.username);
  // both at once rather than one after the other
  const [plan, { count }] = await Promise.all([
    getPlan(supabase, user.id),
    // clients who tapped "I have paid this" and are still waiting to be recorded
    supabase.from("invoices").select("id", { count: "exact", head: true })
      .eq("status", "sent").not("client_says_paid_at", "is", null),
  ]);
  const counts = { "/dashboard/invoices": count ?? 0 };
  const navUser = { name: page.display_name || page.username, avatar: page.avatar_url, accent: page.theme.accent, plan: PLAN_NAME[plan] };
  return <DashShell pageUrl={url} user={navUser} counts={counts}><TimeZoneCookie used={await viewerTimeZone()} />{children}</DashShell>;
}
