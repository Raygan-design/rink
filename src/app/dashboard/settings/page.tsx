import Link from "next/link";
import { signOut } from "@/app/(auth)/actions";
import { DeleteAccount, NameForm, PasswordRow } from "@/app/dashboard/settings/forms";
import { CopyButton } from "@/components/CopyButton";
import { Button, Card, Chip, PageHeader } from "@/components/ui";
import { pageUrl } from "@/lib/brand";
import { requirePage } from "@/lib/session";
import { cx, fmtNumber } from "@/lib/utils";

export const metadata = { title: "Settings" };

const TABS = [
  { key: "account", label: "Account" },
  { key: "domain", label: "Domain" },
  { key: "billing", label: "Plan & billing" },
] as const;

const FREE_CLICKS = 1000;

const PLANS = [
  { name: "Free", price: "₦0", unit: "forever", pitch: ["Unlimited links on your page", "Short links with click tracking", "Bento, List and Featured layouts", "Bio links (3 places)", "loop footer"] },
  { name: "Pro", price: "₦3,500", unit: "/ month", hot: true, pitch: ["Everything in Free", "Your own domain", "Remove loop footer", "Upload your own fonts", "Unlimited bio links", "Export analytics (CSV)"] },
  { name: "Studio", price: "₦9,000", unit: "/ month", pitch: ["Everything in Pro", "5 pages (clients or brands)", "Team seats", "Priority support", "Custom QR with logo"] },
];

export default async function Settings({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: raw } = await searchParams;
  const tab = TABS.find((t) => t.key === raw)?.key ?? "account";
  const { supabase, user, page } = await requirePage();
  const url = pageUrl(page.username);

  let used = 0;
  if (tab === "billing") {
    const start = new Date(); start.setUTCDate(1); start.setUTCHours(0, 0, 0, 0);
    const { count } = await supabase.from("clicks").select("id", { count: "exact", head: true }).gte("ts", start.toISOString());
    used = count ?? 0;
  }

  return (
    <div className="mx-auto max-w-4xl">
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
          <p className="rounded-xl bg-accent-soft px-4 py-3 text-[13px]">Custom domains arrive with the Pro plan. Your loop link keeps working in the meantime.</p>
        </div>
      )}

      {tab === "billing" && (
        <div className="space-y-5">
          <Card>
            <div className="flex flex-wrap items-center gap-4">
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-bold">You're on Free</p>
                <p className="text-[13px] text-muted">Unlimited links · {fmtNumber(FREE_CLICKS)} tracked clicks a month · loop footer</p>
              </div>
              <div className="w-full sm:w-64">
                <p className="mb-1.5 text-right text-xs font-semibold">{fmtNumber(used)} / {fmtNumber(FREE_CLICKS)} clicks used this month</p>
                <div className="h-2 overflow-hidden rounded-full bg-subtle"><i className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (used / FREE_CLICKS) * 100)}%` }} /></div>
              </div>
            </div>
          </Card>
          <div className="grid gap-4 md:grid-cols-3">
            {PLANS.map((p) => (
              <div key={p.name} className={cx("flex flex-col rounded-[22px] p-6", p.hot ? "bg-ink text-white" : "border border-line bg-surface")}>
                <div className="flex items-center justify-between"><h3 className="font-display text-xl font-bold">{p.name}</h3>{p.hot && <Chip>Most popular</Chip>}</div>
                <p className="mt-4"><span className="font-display text-4xl font-bold">{p.price}</span> <span className={cx("text-sm", p.hot ? "text-white/60" : "text-muted")}>{p.unit}</span></p>
                <ul className="mt-5 flex-1 space-y-2 text-[13px]">
                  {p.pitch.map((f) => <li key={f} className="flex gap-2"><span className="text-ok">✓</span>{f}</li>)}
                </ul>
                <button disabled className={cx("mt-6 rounded-xl py-3 text-sm font-semibold", p.hot ? "bg-accent text-white opacity-70" : "border border-line opacity-70")}>
                  {p.name === "Free" ? "Current plan" : "Coming soon"}
                </button>
              </div>
            ))}
          </div>
          <Card title="Pay the way that suits you" sub="Coming with paid plans">
            <ul className="grid gap-3 text-[13px] sm:grid-cols-4">
              {[["Card", "Visa, Mastercard, Verve"], ["Bank transfer", "Via Paystack"], ["Mobile money", "MTN, Airtel, M-Pesa"], ["USSD", "Dial a code"]].map(([t, d]) => (
                <li key={t} className="rounded-xl bg-app px-3.5 py-3"><b className="block">{t}</b><span className="text-muted">{d}</span></li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </div>
  );
}
