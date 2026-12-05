import { SettingsScreen } from "@/components/settings/SettingsScreen";
import { DEMO_USER } from "@/lib/demo-dash";

/** Local only: Settings with the words from Figma D6. */
export default async function DemoSettings({ searchParams }: { searchParams: Promise<{ plans?: string; tab?: string }> }) {
  const { plans, tab } = await searchParams;
  return (
    <SettingsScreen demo phoneList={!plans && !tab} base="/demo/dash" tab={plans === "1" || tab === "billing" ? "billing" : tab === "domain" ? "domain" : tab === "security" ? "security" : "account"} d={{
      user: DEMO_USER, name: "Zuri Bloom", email: "zuri@example.com", newEmail: null, linkLocked: null, username: "zuribloom", host: "rinkbio.com/",
      lastChanged: "3 weeks ago", hasPassword: true, hasGoogle: false, twoStep: false,
      plan: "Free",
      usage: [
        { label: "Smart page rules", used: 1, of: 1 },
      ],
      domainIdea: "zuribloom.com", currency: "GHS", billing: { country: "GH", sub: null, methods: [], receipts: [], testMode: true },
    }} />
  );
}
