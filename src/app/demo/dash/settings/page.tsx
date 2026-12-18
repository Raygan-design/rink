import { SettingsScreen } from "@/components/settings/SettingsScreen";
import { demoBilling } from "@/lib/demo-billing";
import { DEMO_USER } from "@/lib/demo-dash";

/** Local only: Settings with the words from Figma D6. */
export default async function DemoSettings({ searchParams }: { searchParams: Promise<{ plans?: string; tab?: string; bill?: string; plan?: string; period?: string; momo?: string; country?: string }> }) {
  const { plans, tab, bill, plan, period, momo, country } = await searchParams;
  const { sub, methods, receipts } = demoBilling(bill, new Date(), plan, period, momo);
  return (
    <SettingsScreen demo phoneList={!plans && !tab && !bill && !plan} base="/demo/dash" tab={plans === "1" || tab === "billing" || !!bill || !!plan ? "billing" : tab === "domain" ? "domain" : tab === "security" ? "security" : tab === "notifications" ? "notifications" : "account"} d={{
      user: DEMO_USER, name: "Zuri Bloom", email: "zuri@example.com", newEmail: null, linkLocked: null, username: "zuribloom", host: "rinkbio.com/",
      lastChanged: "3 weeks ago", hasPassword: true, hasGoogle: false, twoStep: false, backupLeft: 0,
      plan: sub ? (sub.plan === "pro" ? "Pro" : "Starter") : "Free",
      usage: [
        { label: "Smart page rules", used: 1, of: 1 },
      ],
      domainIdea: "zuribloom.com", currency: "GHS", billing: { country: /^[A-Z]{2}$/.test(country ?? "") ? country! : "GH", sub, methods, receipts, testMode: true },
    }} />
  );
}
