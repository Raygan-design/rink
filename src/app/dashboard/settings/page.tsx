import { headers } from "next/headers";
import Link from "next/link";
import { connectGoogle, signOut } from "@/app/(auth)/actions";
import { DeleteAccount, NameForm, PasswordRow } from "@/app/dashboard/settings/forms";
import { CopyButton } from "@/components/CopyButton";
import { Button, Card, Chip, PageHeader } from "@/components/ui";
import { BillingPlans } from "@/components/settings/BillingPlans";
import { pageUrl } from "@/lib/brand";
import { currencyForCountry } from "@/lib/currency";
import { FREE_CLICKS } from "@/lib/plans";
import { requirePage } from "@/lib/session";
import { cx, fmtNumber } from "@/lib/utils";

export const metadata = { title: "Settings" };

const TABS = [
  { key: "account", label: "Account" },
  { key: "domain", label: "Domain" },
  { key: "billing", label: "Plan & billing" },
] as const;

export default async function Settings({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: raw } = await searchParams;
  const tab = TABS.find((t) => t.key === raw)?.key ?? "account";
  const { supabase, user, page } = await requirePage();
  const url = pageUrl(page.username);
  const hasGoogle = user.identities?.some((i) => i.provider === "google") ?? false;

  let used = 0;
  if (tab === "billing") {
    const start = new Date(); start.setUTCDate(1); start.setUTCHours(0, 0, 0, 0);
    const { count } = await supabase.from("clicks").select("id", { count: "exact", head: true }).gte("ts", start.toISOString());
    used = count ?? 0;
  }

  return (
    <div className={cx("mx-auto", tab === "billing" ? "max-w-6xl" : "max-w-4xl")}>
      <PageHeader title="Settings" />
      <nav className="mb-6 flex gap-5 border-b border-line">
        {TABS.map((t) => (
          <Link key={t.key} href={`/dashboard/settings?tab=${t.key}`}
            className={cx("-mb-px border-b-2 pb-3 text-sm", tab === t.key ? "border-accent font-semibold" : "border-transparent font-medium text-muted hover:text-ink")}>{t.label}</Link>
        ))}
      </nav>

      {tab === "account" && (
        <div className="space-y-5">
          <Card title="Profile" sub="Shown on your page">
            <div className="space-y-5">
              <NameForm name={page.display_name} />
              <div>
                <p className="mb-1.5 text-[13px] font-semibold">Your link</p>
                <div className="flex items-center gap-1 rounded-xl border border-line bg-app px-3.5 py-3 text-sm font-semibold">
                  <span className="min-w-0 flex-1 truncate">{url.replace(/^https?:\/\//, "")}</span><CopyButton text={url} />
                </div>
              </div>
            </div>
          </Card>
          <Card title="Login & security">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-[13px] font-semibold">Email</p>
                <div className="flex items-center justify-between gap-2 rounded-xl border border-line px-3.5 py-3 text-sm font-medium">
                  <span className="truncate">{user.email}</span>{user.email_confirmed_at && <Chip tone="ok">Verified</Chip>}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-[13px] font-semibold">Password</p>
                <PasswordRow />
              </div>
              <div className="sm:col-span-2">
                <p className="mb-1.5 text-[13px] font-semibold">Google</p>
                {hasGoogle ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-line px-3.5 py-3 text-sm font-medium">
                    <span className="flex items-center gap-2.5"><span className="font-display text-base font-bold text-[#4285F4]">G</span> Connected · sign in with Google or email</span><Chip tone="ok">On</Chip>
                  </div>
                ) : (
                  <form action={connectGoogle}>
                    <button className="flex w-full items-center justify-between gap-2 rounded-xl border border-line px-3.5 py-3 text-sm font-medium hover:bg-subtle">
                      <span className="flex items-center gap-2.5"><span className="font-display text-base font-bold text-[#4285F4]">G</span> Connect Google</span><span className="text-[13px] font-semibold text-accent">Connect</span>
                    </button>
                  </form>
                )}
                <p className="mt-1.5 text-xs text-muted">Sign in with one tap next time. Your page and links stay the same.</p>
              </div>
            </div>
          </Card>
          <form action={signOut}><Button kind="ghost">Log out</Button></form>
          <DeleteAccount username={page.username} />
        </div>
      )}

      {tab === "domain" && (
        <div className="space-y-5">
          <div className="flex items-center gap-4 rounded-[20px] bg-ink p-5 text-white">
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg font-bold">Use your own domain</p>
              <p className="mt-0.5 text-sm text-white/70">Show your page at links.yourname.com instead of {url.replace(/^https?:\/\//, "")}.</p>
            </div>
            <Chip>Pro</Chip>
          </div>
          <Card title="How it will work">
            <ol className="space-y-4 text-sm">
              {[["Add your domain", "Type the address you own, like links.yourname.com."], ["Add two records at your domain provider", "A CNAME and a TXT record. We show you exactly what to copy."], ["We connect it and secure it", "Your page loads on your domain with a free SSL certificate."]].map(([t, d], i) => (
                <li key={t} className="flex gap-3.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-subtle text-xs font-bold">{i + 1}</span>
                  <span><b className="block">{t}</b><span className="text-muted">{d}</span></span>
                </li>
              ))}
            </ol>
          </Card>
          <p className="rounded-xl bg-accent-soft px-4 py-3 text-[13px]">Custom domains arrive with the Pro plan. Your Rink link keeps working in the meantime.</p>
        </div>
      )}

      {tab === "billing" && (
        <div className="space-y-5">
          <Card>
            <div className="flex flex-wrap items-center gap-4">
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-bold">You're on Free</p>
                <p className="text-[13px] text-muted">Unlimited links · {fmtNumber(FREE_CLICKS)} tracked clicks a month · 3 bio links · 1 Smart page rule</p>
              </div>
              <div className="w-full sm:w-64">
                <p className="mb-1.5 text-right text-xs font-semibold">{fmtNumber(used)} / {fmtNumber(FREE_CLICKS)} clicks used this month</p>
                <div className="h-2 overflow-hidden rounded-full bg-subtle"><i className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (used / FREE_CLICKS) * 100)}%` }} /></div>
              </div>
            </div>
          </Card>
          <BillingPlans currency={currencyForCountry((await headers()).get("x-vercel-ip-country"))} />
          <Card title="Pay the way that suits you" sub="Coming with paid plans">
            <ul className="grid gap-3 text-[13px] sm:grid-cols-4">
              {[["Mobile money", "MTN MoMo, Vodafone Cash, AirtelTigo Money"], ["Card", "Visa, Mastercard"], ["Bank transfer", "Via Paystack"], ["Cancel any time", "7-day free trial on every paid plan"]].map(([t, d]) => (
                <li key={t} className="rounded-xl bg-app px-3.5 py-3"><b className="block">{t}</b><span className="text-muted">{d}</span></li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </div>
  );
}
