import { headers } from "next/headers";
import { SettingsScreen } from "@/components/settings/SettingsScreen";
import { BRAND } from "@/lib/brand";
import { backupCodesLeft } from "@/lib/backup-codes-store";
import { cleanPrefs } from "@/lib/email-prefs";
import { currencyForCountry } from "@/lib/currency";
import { ensureCountry, loadBilling, syncBilling, testPayments } from "@/lib/billing-server";
import { hasAdmin } from "@/lib/supabase/admin";
import { getPlan, PLAN_LIMITS, PLAN_NAME } from "@/lib/plan-limits";
import { requirePage } from "@/lib/session";
import { dayMonth, nextLinkChange } from "@/lib/link-rule";
import { sinceWords } from "@/lib/utils";

const lockedLine = (at?: string | null) => { const d = nextLinkChange(at); return d ? `You can change it again on ${dayMonth(d)}.` : null; };

export const metadata = { title: "Settings" };

/** "Ayo Rivers" → "ayorivers.com", for the example in "Your own domain". */
const domainIdea = (name: string, username: string) => `${(name.toLowerCase().replace(/[^a-z0-9]/g, "") || username.replace(/[^a-z0-9]/g, "")).slice(0, 24)}.com`;

export default async function Settings({ searchParams }: { searchParams: Promise<{ tab?: string; plans?: string; changed?: string }> }) {
  const sp = await searchParams;
  const { supabase, user, page } = await requirePage();
  if (hasAdmin()) await syncBilling(user.id).catch(() => {});
  const plan = await getPlan(supabase, user.id);
  if (hasAdmin()) await ensureCountry(user.id).catch(() => null);
  const bill = hasAdmin() ? await loadBilling(user.id) : { country: null, sub: null, methods: [], receipts: [] };
  const limits = PLAN_LIMITS[plan];
  const meta = (user.user_metadata ?? {}) as { password_changed_at?: string };
  const providers = new Set((user.identities ?? []).map((i) => i.provider));

  return (
    // "changed=email" only counts if no new email is still waiting (the other link may be unopened)
    <SettingsScreen phoneList={!sp.tab && !sp.plans && !sp.changed} notice={sp.changed === "half" || (sp.changed === "email" && user.new_email) ? "half" : sp.changed === "email" ? "done" : undefined} tab={sp.plans === "1" || sp.tab === "billing" ? "billing" : sp.tab === "domain" ? "domain" : sp.tab === "security" ? "security" : sp.tab === "notifications" ? "notifications" : "account"} d={{
      user: { name: page.display_name || page.username, avatar: page.avatar_url, accent: page.theme.accent, plan: PLAN_NAME[plan] },
      name: page.display_name,
      email: user.email ?? "",
      phone: user.phone && user.phone_confirmed_at ? (user.phone.startsWith("+") ? user.phone : `+${user.phone}`) : "",
      newEmail: user.new_email ?? null,
      username: page.username,
      linkLocked: lockedLine(page.username_changed_at),
      host: `${BRAND.host}/`,
      searchable: page.searchable !== false,
      emailPrefs: cleanPrefs(page.email_prefs),
      hasPassword: providers.has("email"),
      hasGoogle: providers.has("google"),
      twoStep: (user.factors ?? []).some((f) => f.factor_type === "totp" && f.status === "verified"),
      backupLeft: await backupCodesLeft(user.id),
      lastChanged: sinceWords(meta.password_changed_at ?? user.created_at),
      plan: PLAN_NAME[plan],
      // links and clicks are never counted against a plan, so the only thing to show is Smart rules
      usage: [
        { label: "Smart page rules", used: (page.smart_rules ?? []).length, of: limits.smartRules },
      ],
      domainIdea: domainIdea(page.display_name, page.username),
      support: process.env.SUPPORT_EMAIL || null,
      currency: currencyForCountry(bill.country ?? (await headers()).get("x-vercel-ip-country")),
      billing: { ...bill, testMode: testPayments() },
    }} />
  );
}
