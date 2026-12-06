import { SettingsScreen } from "@/components/settings/SettingsScreen";
import { DEMO_USER } from "@/lib/demo-dash";

/** Local only: Settings with the words from Figma D6. */
export default async function DemoSettings({ searchParams }: { searchParams: Promise<{ plans?: string; tab?: string; bill?: string }> }) {
  const { plans, tab, bill } = await searchParams;
  const methods = [
    { id: "m1", kind: "momo" as const, brand: "mtn" as const, last4: "4567", masked: "024 *** 4567", exp_month: null, exp_year: null, nickname: "Main MoMo", is_default: true, is_backup: false },
    { id: "m2", kind: "card" as const, brand: "visa" as const, last4: "4242", masked: "•••• 4242", exp_month: 8, exp_year: 2028, nickname: null, is_default: false, is_backup: true },
  ];
  const receipts = [
    { id: "r1", plan: "Pro", period: "monthly", currency: "GHS", amount: 99, status: "paid" as const, method_label: "MTN MoMo 4567", created_at: "2026-11-05T10:00:00Z" },
    { id: "r2", plan: "Pro", period: "monthly", currency: "GHS", amount: 99, status: "failed" as const, method_label: "Visa 4242", created_at: "2026-10-05T10:00:00Z" },
  ];
  const sub = bill ? { plan: "pro" as const, period: "monthly" as const, currency: "GHS" as const, amount: 99, status: bill === "late" ? "past_due" as const : "active" as const, period_end: "2026-12-05T00:00:00Z", cancel_at_period_end: bill === "ending", method_id: "m1", last_failed_at: bill === "late" ? "2026-12-01T00:00:00Z" : null } : null;
  return (
    <SettingsScreen demo phoneList={!plans && !tab && !bill} base="/demo/dash" tab={plans === "1" || tab === "billing" || !!bill ? "billing" : tab === "domain" ? "domain" : tab === "security" ? "security" : "account"} d={{
      user: DEMO_USER, name: "Zuri Bloom", email: "zuri@example.com", newEmail: null, linkLocked: null, username: "zuribloom", host: "rinkbio.com/",
      lastChanged: "3 weeks ago", hasPassword: true, hasGoogle: false, twoStep: false, backupLeft: 0,
      plan: "Free",
      usage: [
        { label: "Smart page rules", used: 1, of: 1 },
      ],
      domainIdea: "zuribloom.com", currency: "GHS", billing: { country: "GH", sub, methods: bill ? methods : [], receipts: bill ? receipts : [], testMode: true },
    }} />
  );
}
