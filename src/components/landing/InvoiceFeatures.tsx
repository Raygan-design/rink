import { Check } from "lucide-react";
import { LinkButton } from "@/components/ui";
import { BRAND } from "@/lib/brand";
import { cx } from "@/lib/utils";

/**
 * Landing page: what invoices do, in four cards with small product pictures
 * (create, share, track, remind). Matches the "Invoices" section of L1/L2 in
 * Figma. Everything shown exists in the app today; Rink never takes payments.
 * Amounts are in dollars so the section reads for any country.
 */
const tag = "text-xs font-bold uppercase tracking-[0.06em] text-accent";

function Card({ eyebrow, title, body, children }: { eyebrow: string; title: string; body: string; children: React.ReactNode }) {
  return (
    <article className="flex min-w-0 flex-col gap-5 rounded-[28px] border border-line bg-surface p-5 md:p-7">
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

export function InvoiceFeatures() {
  return (
    <section id="invoices" className="scroll-mt-4 bg-surface py-14 md:py-28">
      <div className="mx-auto max-w-[1440px] px-5 md:px-20">
        <div className="mx-auto max-w-[820px] md:text-center">
          <p className={tag}>Invoices</p>
          <h2 className="mt-3 font-display text-[34px] font-bold leading-[1.06] tracking-[-0.02em] md:text-[52px]">Create, share and track every invoice</h2>
          <p className="mt-4 text-base leading-relaxed text-muted md:text-[19px]">Branded invoices in a minute. Send them your way, and always know where each one stands.</p>
        </div>

        <div className="mx-auto mt-10 grid max-w-[1200px] gap-4 md:mt-14 md:gap-5 lg:grid-cols-2">
          <Card eyebrow="Create" title="Create it in four quick steps" body="Pick a look, add your logo, and watch it build as you type.">
            <Stage className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px] sm:items-start">
              <div className="min-w-0 space-y-2.5">
                <div className="grid grid-cols-4 rounded-[10px] bg-subtle p-[3px] text-center text-xs">
                  {["1 Who", "2 What", "3 Pay", "4 Look"].map((s, i) => (
                    <span key={s} className={cx("rounded-lg py-1.5", i === 1 ? "bg-surface font-semibold shadow-sm" : "font-medium text-muted")}>{s}</span>
                  ))}
                </div>
                {[["Brand shoot", "1 ×", "$500"], ["Edited photos", "20 ×", "$10"]].map(([a, q, p]) => (
                  <div key={a} className="flex items-center gap-2.5 rounded-[10px] border border-line bg-surface px-3 py-2.5 text-[13px]">
                    <span className="min-w-0 flex-1 truncate font-medium">{a}</span><span className="text-xs text-muted">{q}</span><span className="font-semibold">{p}</span>
                  </div>
                ))}
                <p className="flex items-baseline justify-between pt-1 text-[13px] font-semibold">Total <span className="font-display text-lg font-bold">$700</span></p>
              </div>
              <div className="overflow-hidden rounded-[14px] border border-line bg-surface">
                <div className="flex items-center gap-2 bg-accent p-3 text-white">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-white text-[11px] font-bold text-accent">A</span>
                  <b className="min-w-0 flex-1 truncate text-xs">Ayo Rivers</b>
                  <b className="font-display text-xs">INV-0013</b>
                </div>
                <div className="space-y-1 p-3 text-[10px]">
                  <p className="text-muted">Billed to</p>
                  <p className="text-[11px] font-semibold">Serwaa Events</p>
                  <p className="flex items-baseline justify-between pt-1 text-[11px] font-semibold">Total <b className="font-display text-sm">$700</b></p>
                </div>
              </div>
            </Stage>
          </Card>

          <Card eyebrow="Share" title="Share it your way" body="Send a link or a PDF by WhatsApp, email or anywhere.">
            <Stage className="space-y-2">
              <div className="grid grid-cols-2 gap-2 text-center text-[13px] font-semibold">
                <span className="rounded-xl bg-ink px-3 py-3 text-white">Copy link</span>
                <span className="rounded-xl border border-line bg-surface px-3 py-3">Download PDF</span>
                <span className="rounded-xl bg-[#25D366] px-3 py-3 text-white">WhatsApp</span>
                <span className="rounded-xl border border-line bg-surface px-3 py-3">Email</span>
              </div>
              <div className="rounded-xl bg-surface px-3 py-2.5">
                <p className="text-xs font-semibold">Invoice INV-0013 · $700</p>
                <p className="text-[11px] font-medium text-[#2E6BE6]">{BRAND.host}/i/ayo-0013</p>
              </div>
            </Stage>
          </Card>

          <Card eyebrow="Track" title="Know where every invoice stands" body="See when it’s opened and record payments as they come in.">
            <Stage className="space-y-2">
              <div className="flex items-center gap-2.5 rounded-xl bg-surface px-3 py-2.5">
                <i className="block h-2.5 w-2.5 shrink-0 rounded-full bg-accent" />
                <span className="min-w-0 flex-1"><b className="block truncate text-xs font-semibold">Serwaa Events opened your invoice</b><span className="block truncate text-[11px] text-muted">INV-0013 · seen 3 times</span></span>
                <span className="text-[11px] text-muted">2m</span>
              </div>
              <div className="space-y-2 rounded-xl bg-surface px-3 py-3">
                <p className="flex justify-between text-xs font-semibold">Payment recorded <span className="text-ok">$350 of $700</span></p>
                <div className="h-2 overflow-hidden rounded-full bg-subtle"><i className="block h-full w-1/2 rounded-full bg-ok" /></div>
                <p className="flex items-center justify-between text-[11px] text-muted">Bank transfer · 18 Nov <span className="rounded-full bg-[#E8EEFC] px-2 py-0.5 font-semibold text-[#2E6BE6]">Part paid</span></p>
              </div>
            </Stage>
          </Card>

          <Card eyebrow="Remind" title="Remind clients in one tap" body="A friendly reminder by WhatsApp or email, written for you.">
            <Stage className="space-y-2.5 bg-[#EFE7DD]">
              <p className="rounded-[14px] bg-[#DCF8C6] p-3 text-xs leading-relaxed">Hi Zenith, a friendly reminder about invoice INV-0011 for $600. You can see it here: {BRAND.host}/i/ayo-0011</p>
              <div className="flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1 rounded-[10px] bg-[#25D366] px-3 py-2 text-xs font-semibold text-white"><Check size={13} strokeWidth={3} /> WhatsApp reminder</span>
                <span className="rounded-[10px] border border-line bg-surface px-3 py-2 text-xs font-semibold">Email reminder</span>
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
