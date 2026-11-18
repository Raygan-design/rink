import { Check } from "lucide-react";
import { LinkButton } from "@/components/ui";
import { BRAND } from "@/lib/brand";
import { cx } from "@/lib/utils";

/**
 * Landing page: what invoices do, shown as six cards with small product
 * pictures (the editor, looks, sending, opened, reminder, the list).
 * Matches the "Invoices" section of L1/L2 in Figma.
 * Everything shown here exists in the app today; Rink never takes payments.
 */
const tag = "text-xs font-bold uppercase tracking-[0.06em] text-accent";

function Card({ eyebrow, title, body, className, children }: { eyebrow: string; title: string; body: string; className?: string; children: React.ReactNode }) {
  return (
    <article className={cx("flex min-w-0 flex-col gap-5 rounded-[28px] border border-line bg-surface p-5 md:p-7", className)}>
      <div className="space-y-2">
        <p className={tag}>{eyebrow}</p>
        <h3 className="font-display text-[22px] font-bold leading-tight tracking-[-0.01em] md:text-[26px]">{title}</h3>
        <p className="text-[15px] leading-relaxed text-muted">{body}</p>
      </div>
      <div className="mt-auto">{children}</div>
    </article>
  );
}

const Stage = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <div className={cx("rounded-[20px] bg-app p-4 md:p-5", className)}>{children}</div>
);

const PILL: Record<string, string> = {
  Draft: "bg-subtle text-muted", Sent: "bg-[#E8EEFC] text-[#2E6BE6]", Overdue: "bg-[#FEF3F2] text-danger", Paid: "bg-ok-soft text-ok",
};

export function InvoiceFeatures() {
  return (
    <section id="invoices" className="scroll-mt-4 bg-surface py-14 md:py-28">
      <div className="mx-auto max-w-[1440px] px-5 md:px-20">
        <div className="mx-auto max-w-[820px] md:text-center">
          <p className={tag}>Invoices</p>
          <h2 className="mt-3 font-display text-[34px] font-bold leading-[1.06] tracking-[-0.02em] md:text-[52px]">Professional invoices in a minute. Every one of them tracked.</h2>
          <p className="mt-4 text-base leading-relaxed text-muted md:text-[19px]">Stop sending prices in DMs and screenshots of Word documents. Make a clean, branded invoice on your phone, send it as a link, and always know who has opened it, who has paid and who is late.</p>
        </div>

        <div className="mx-auto mt-10 grid max-w-[1200px] gap-4 md:mt-14 md:gap-5 lg:grid-cols-3">
          {/* 1 · the editor */}
          <Card className="lg:col-span-2" eyebrow="Create" title="Four quick steps, with a live preview"
            body="Who it’s for, what you did, how to pay, how it looks. Your invoice builds itself as you type.">
            <Stage className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_230px] sm:items-start">
              <div className="min-w-0 space-y-2.5">
                <div className="grid grid-cols-4 rounded-[10px] bg-subtle p-[3px] text-center text-xs">
                  {["1 Who", "2 What", "3 Pay", "4 Look"].map((s, i) => (
                    <span key={s} className={cx("rounded-lg py-1.5", i === 1 ? "bg-surface font-semibold shadow-sm" : "font-medium text-muted")}>{s}</span>
                  ))}
                </div>
                <p className="pt-1 font-display text-base font-bold">What did you do?</p>
                {[["Birthday shoot · full day", "1 ×", "GH₵500"], ["Edited photos", "20 ×", "GH₵10"]].map(([a, q, p]) => (
                  <div key={a} className="flex items-center gap-2.5 rounded-[10px] border border-line bg-surface px-3 py-2.5 text-[13px]">
                    <span className="min-w-0 flex-1 truncate font-medium">{a}</span><span className="text-xs text-muted">{q}</span><span className="font-semibold">{p}</span>
                  </div>
                ))}
                <p className="px-0.5 text-xs font-semibold text-accent">+ Add a line</p>
                <p className="flex items-baseline justify-between pt-1 text-[13px] font-semibold">Total <span className="font-display text-lg font-bold">GH₵900</span></p>
              </div>
              <div className="overflow-hidden rounded-[14px] border border-line bg-surface">
                <div className="flex items-center gap-2 bg-accent p-3 text-white">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-white text-[11px] font-bold text-accent">A</span>
                  <span className="min-w-0 flex-1"><b className="block text-xs">Ayo Rivers</b><span className="block text-[9px] opacity-80">Photographer</span></span>
                  <span className="text-right"><span className="block text-[9px] font-bold tracking-[0.06em] opacity-80">INVOICE</span><b className="font-display text-xs">INV-0013</b></span>
                </div>
                <div className="space-y-1.5 p-3 text-[10px]">
                  <p className="text-muted">Billed to</p>
                  <p className="text-[11px] font-semibold">Serwaa Events</p>
                  <p className="flex justify-between text-muted">Birthday shoot <b className="font-semibold text-ink">GH₵500</b></p>
                  <p className="flex justify-between text-muted">Edited photos × 20 <b className="font-semibold text-ink">GH₵200</b></p>
                  <p className="flex items-baseline justify-between pt-1 text-[11px] font-semibold">Total <b className="font-display text-sm">GH₵900</b></p>
                </div>
              </div>
            </Stage>
          </Card>

          {/* 2 · looks and logo */}
          <Card eyebrow="Your brand" title="Your logo and colours on every invoice"
            body="Pick a look, add your logo and colours once. Every invoice after that is on brand.">
            <Stage className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {[["Clean", "#14130F"], ["Bold", "#FF5A36"], ["Classic", "#1E2A5A"]].map(([n, c], i) => (
                  <div key={n} className={cx("rounded-xl bg-surface p-2.5", i === 0 ? "border-2 border-ink" : "border border-line")}>
                    <i className="block h-2 w-10 rounded-full" style={{ background: c }} />
                    <p className="mt-2 font-display text-sm font-bold">GH₵900</p>
                    <p className="text-[11px] font-semibold text-muted">{n}</p>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-surface px-3 py-2.5">
                <span className="grid h-6 w-6 place-items-center rounded-md bg-accent text-[11px] font-bold text-white">A</span>
                <span className="flex-1 text-xs font-semibold">Your logo</span>
                {["#FF5A36", "#14130F", "#2E6BE6", "#1F9D6B"].map((c) => <i key={c} className="block h-5 w-5 rounded-full" style={{ background: c }} />)}
              </div>
            </Stage>
          </Card>

          {/* 3 · send */}
          <Card eyebrow="Send" title="Send a link, not a PDF"
            body="Share it on WhatsApp, email or anywhere. Your client opens it on any phone, no app and no account.">
            <Stage className="bg-[#EFE7DD]">
              <div className="space-y-2 rounded-[14px] bg-[#DCF8C6] p-3 text-xs leading-relaxed">
                <p>Hi Serwaa, here’s the invoice for the birthday shoot.</p>
                <div className="rounded-[10px] bg-surface p-2.5">
                  <p className="font-semibold">Invoice INV-0013 · GH₵900</p>
                  <p className="text-[11px] text-muted">From Ayo Rivers · due 2 Dec</p>
                  <p className="text-[11px] font-medium text-[#2E6BE6]">{BRAND.host}/i/ayo-0013</p>
                </div>
                <p className="text-right text-[10px] text-muted">10:14 ✓✓</p>
              </div>
            </Stage>
          </Card>

          {/* 4 · opened */}
          <Card eyebrow="Track" title="Know the moment it’s opened"
            body="See when they open it and how many times. No more “did you see my message?”">
            <Stage className="space-y-2">
              {[["Serwaa Events opened your invoice", "INV-0013 · seen 3 times", "2m", "bg-accent"], ["Kwame Studios opened your invoice", "INV-0012 · seen once", "1h", "bg-[#2E6BE6]"]].map(([t, s, w, c]) => (
                <div key={t} className="flex items-center gap-2.5 rounded-xl bg-surface px-3 py-2.5">
                  <i className={cx("block h-2.5 w-2.5 shrink-0 rounded-full", c)} />
                  <span className="min-w-0 flex-1"><b className="block truncate text-xs font-semibold">{t}</b><span className="block truncate text-[11px] text-muted">{s}</span></span>
                  <span className="text-[11px] text-muted">{w}</span>
                </div>
              ))}
            </Stage>
          </Card>

          {/* 5 · follow up */}
          <Card eyebrow="Follow up" title="Follow up without the awkwardness"
            body="One tap opens a polite WhatsApp reminder, already written. Mark it paid when the money lands.">
            <Stage className="space-y-2.5 bg-[#EFE7DD]">
              <p className="rounded-[14px] bg-[#DCF8C6] p-3 text-xs leading-relaxed">Hi Zenith, a friendly reminder about invoice INV-0011 for GH₵600. You can see it here: {BRAND.host}/i/ayo-0011</p>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-[10px] border border-line bg-surface px-3 py-2 text-xs font-semibold">Send a reminder</span>
                <span className="inline-flex items-center gap-1 rounded-[10px] bg-ok px-3 py-2 text-xs font-semibold text-white"><Check size={13} strokeWidth={3} /> Mark as paid</span>
              </div>
            </Stage>
          </Card>

          {/* 6 · the list */}
          <Card className="lg:col-span-3" eyebrow="Overview" title="Every invoice, one clear list"
            body="Draft, sent, overdue or paid, plus what came in this month and what you’re still owed.">
            <Stage className="space-y-3">
              <div className="grid gap-2.5 sm:grid-cols-3">
                {[["Paid this month", "GH₵4,250", "+18% vs last month", ""], ["Waiting", "GH₵2,100", "3 invoices out", ""], ["Overdue", "GH₵600", "1 invoice · 4 days late", "text-danger"]].map(([l, v, s, c]) => (
                  <div key={l} className="rounded-[14px] bg-surface p-4">
                    <p className="text-xs font-medium text-muted">{l}</p>
                    <p className={cx("font-display text-[26px] font-bold", c)}>{v}</p>
                    <p className="text-[11px] text-muted">{s}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {["All 12", "Drafts 2", "Sent 4", "Overdue 1", "Paid 5"].map((s, i) => (
                  <span key={s} className={cx("rounded-full px-3 py-1.5 text-xs font-semibold", i === 0 ? "bg-ink text-white" : "border border-line bg-surface")}>{s}</span>
                ))}
              </div>
              <div className="space-y-2">
                {[["S", "Serwaa Events", "INV-0013 · Birthday shoot", "GH₵900", "Draft"], ["K", "Kwame Studios", "INV-0012 · Brand shoot", "GH₵1,800", "Sent"], ["Z", "Zenith Media", "INV-0011 · Logo animation", "GH₵600", "Overdue"], ["A", "Ama Boateng", "INV-0010 · Photo edits", "GH₵450", "Paid"]].map(([i, n, w, a, s]) => (
                  <div key={n} className="flex items-center gap-3 rounded-xl bg-surface px-3.5 py-2.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-white">{i}</span>
                    <span className="min-w-0 flex-1"><b className="block truncate text-[13px] font-semibold">{n}</b><span className="block truncate text-[11px] text-muted">{w}</span></span>
                    <span className="font-display text-[15px] font-bold">{a}</span>
                    <span className={cx("hidden rounded-full px-2 py-0.5 text-[11px] font-semibold sm:inline", PILL[s])}>{s}</span>
                  </div>
                ))}
              </div>
            </Stage>
          </Card>
        </div>

        <div className="mt-10 flex justify-center">
          <LinkButton href="/signup" kind="accent">Create your first invoice</LinkButton>
        </div>
      </div>
    </section>
  );
}
