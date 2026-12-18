import { UpgradedWindow } from "@/components/plan/UpgradeDialog";
import { SetupNotice } from "@/components/SetupNotice";
import { DashShell } from "@/components/dashboard/DashShell";
import { TimeZoneCookie } from "@/components/dashboard/TimeZoneCookie";
import { PostHogDash } from "@/components/dashboard/PostHogDash";
import { unreadAnswers } from "@/lib/form-data";
import { viewerTimeZone } from "@/lib/stats-load";
import { pageUrl } from "@/lib/brand";
import { getPlan, PLAN_NAME } from "@/lib/plan-limits";
import { plansEnforced } from "@/lib/plan-switch-server";
import { PlanLockProvider } from "@/components/plan/PlanLock";
import { loadBilling, syncBillingIfStale, testPayments } from "@/lib/billing-server";
import { hasAdmin } from "@/lib/supabase/admin";
import { keepAccount } from "@/app/dashboard/settings/actions";
import { requirePage } from "@/lib/session";
import { hasSupabase } from "@/lib/supabase/server";

export const metadata = { title: "Dashboard", robots: { index: false, follow: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  if (!hasSupabase()) return <SetupNotice />;
  const { page, supabase, user } = await requirePage();
  const url = pageUrl(page.username);
  // bring a paid plan up to date (renew, end) at most once an hour per owner: one small query when nothing is due
  if (hasAdmin()) await syncBillingIfStale(user.id).catch(() => {});
  // both at once rather than one after the other
  const [plan, { count }, forms] = await Promise.all([
    getPlan(supabase, user.id),
    // clients who tapped "I have paid this" and are still waiting to be recorded
    supabase.from("invoices").select("id", { count: "exact", head: true })
      .eq("status", "sent").not("client_says_paid_at", "is", null),
    // answers nobody has opened yet, for the number beside Forms
    unreadAnswers(supabase),
  ]);
  // every locked thing opens the same upgrade window over the screen: it needs what the pay windows need (only when plans are on and there is something to upgrade to)
  const enforced = await plansEnforced();
  const billing = enforced && plan !== "pro" ? { ...(hasAdmin() ? await loadBilling(user.id) : { country: null, sub: null, methods: [], receipts: [] }), testMode: testPayments(), email: "" } : undefined;
  const counts = { "/dashboard/invoices": count ?? 0, "/dashboard/forms": forms };
  const navUser = { name: page.display_name || page.username, avatar: page.avatar_url, accent: page.theme.accent, plan: PLAN_NAME[plan] };
  return <PlanLockProvider plan={plan} billing={billing} enforced={enforced}><DashShell pageUrl={url} user={navUser} counts={counts}><TimeZoneCookie used={await viewerTimeZone()} /><UpgradedWindow /><PostHogDash userId={user.id} />{page.delete_requested_at && (
    <form action={keepAccount} className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-[#F3C9C2] bg-[#FEF3F2] p-4 text-sm">
      <p className="min-w-[220px] flex-1"><b>Your account is set to be deleted on {new Date(new Date(page.delete_requested_at).getTime() + 14 * 864e5).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.</b> Your page is hidden. Press Keep my account to stop it.</p>
      <button className="h-10 rounded-[10px] bg-ink px-4 text-[13px] font-semibold text-white">Keep my account</button>
    </form>
  )}{children}</DashShell></PlanLockProvider>;
}
