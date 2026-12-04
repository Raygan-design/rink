"use client";

import type { ReactNode } from "react";
import { CopyButton } from "@/components/CopyButton";
import { FONTS } from "@/lib/font-stacks";
import { money, niceDate, PAY_KINDS, totals, type InvoiceLook, type PayMethod } from "@/lib/invoices";
import { cx, readableOn } from "@/lib/utils";
import type { PaperClient, PaperInvoice, PaperOwner, PaperPart } from "./InvoicePaper";

/**
 * Template 2, "Side panel" (Figma F15 and its Clean / Classic frames): who it is from, the number, the dates and how to pay sit in a column;
 * the bill sits beside it. On a phone the column becomes a header with the amount due. The look (Clean, Bold, Classic) and colour work as in the Band layout.
 */
export function InvoicePaperSide({
  inv, client, owner, pay, look, paid = 0, highlight = null, onPick, copyable = false, className, badge, totalLabel = "Total", payTitle = "How to pay", footer,
}: {
  inv: PaperInvoice; client: PaperClient | null; owner: PaperOwner; pay: PayMethod[]; look: InvoiceLook;
  paid?: number; highlight?: PaperPart | null; onPick?: (part: PaperPart) => void; copyable?: boolean; className?: string;
  badge?: ReactNode; totalLabel?: string; payTitle?: string; footer?: ReactNode;
}) {
  const t = totals(inv);
  const m = (n: number) => money(inv.currency, n);
  const display = { fontFamily: FONTS[look.font]?.stack };
  const editing = Boolean(onPick);
  const panel = look.template === "bold" ? look.colour : look.template === "classic" ? "#14130F" : "#FFFFFF";
  const on = look.template === "clean" ? "#14130F" : readableOn(panel);
  const soft = look.template === "clean" ? "#6B6A63" : `${on}B3`;
  const rule = look.template === "clean" ? "#E7E5DF" : `${on}2E`;
  const picture = look.logo || owner.avatar;
  const left = Math.max(0, t.total - paid);
  const lines = inv.items.filter((i) => i.title.trim() || i.price > 0);

  const part = (key: PaperPart, children: ReactNode, extra?: string) => editing ? (
    <div role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); onPick?.(key); }}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick?.(key); } }}
      className={cx("-mx-2 cursor-pointer rounded-xl px-2 py-2 outline-none transition",
        highlight === key ? "ring-2 ring-accent" : "hover:ring-2 hover:ring-accent/30 focus-visible:ring-2 focus-visible:ring-accent/60", extra)}>
      {children}
    </div>
  ) : <div className={extra}>{children}</div>;

  const amount = (
    <span className="font-bold leading-none tracking-tight" style={display}>{m(left > 0 && paid > 0 ? left : t.total)}</span>
  );

  const payRows = pay.length === 0 ? (
    <p className="mt-1 text-xs" style={{ color: soft }}>{editing ? "Add a way to pay in step 3." : "Ask for payment details."}</p>
  ) : (
    <ul className={cx("mt-2", copyable ? "space-y-2" : "space-y-2.5")}>
      {pay.map((p) => (
        <li key={p.id} className="flex flex-col items-start gap-1.5">
          <span className="min-w-0 max-w-full">
            <span className="block text-[11px]" style={{ color: soft }}>{p.label || PAY_KINDS.find((k) => k.value === p.kind)?.label}</span>
            <span className="block break-words text-xs font-semibold">{p.details}</span>
          </span>
          {copyable && p.details && <CopyButton text={p.details} label="Copy" className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-black/10 px-2.5 py-1.5 text-current hover:bg-black/15 print:hidden" />}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="@container">
    <article className={cx("relative overflow-hidden rounded-2xl bg-white text-ink shadow-[0_10px_28px_rgba(0,0,0,0.12)] @xl:grid @xl:grid-cols-[250px_minmax(0,1fr)]", className)}>
      {/* the column (a header on a phone) */}
      <aside className="flex flex-col gap-4 px-6 py-6 @xl:px-6"
        style={{ background: panel, color: on, borderRight: look.template === "classic" ? `4px solid ${look.colour}` : look.template === "clean" ? `1px solid ${rule}` : undefined }}>
        <div>
          {picture
             
            ? <img src={picture} alt="" className="h-11 w-11 rounded-full bg-white object-cover" />
            : <span className="grid h-11 w-11 place-items-center rounded-full text-base font-bold"
                style={{ ...display, background: look.template === "bold" ? "#FFFFFF" : look.colour, color: look.template === "bold" ? look.colour : readableOn(look.colour) }}>
                {(owner.name || "?").slice(0, 1).toUpperCase()}
              </span>}
          <p className="mt-3 truncate text-[17px] font-bold leading-tight tracking-tight" style={display}>{owner.name}</p>
          {owner.tagline && <p className="truncate text-[11px]" style={{ color: soft }}>{owner.tagline}</p>}
        </div>

        <div className="border-t pt-4" style={{ borderColor: rule }}>
          <div className="flex items-baseline justify-between gap-3 @xl:block">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em]" style={{ color: soft }}>Invoice</p>
            <p className="text-[15px] font-bold" style={display}>{inv.number}</p>
          </div>
          {/* phone only: the amount due sits in the header */}
          <div className="mt-3 @xl:hidden">
            <p className="text-[11px]" style={{ color: soft }}>Amount due</p>
            <p className="mt-0.5 text-[34px]">{amount}</p>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] @xl:block @xl:space-y-3">
            <p className="hidden @xl:block"><span className="block" style={{ color: soft }}>Sent</span><span className="block text-xs font-semibold">{niceDate(inv.issue_date)}</span></p>
            {inv.due_date && <p><span className="hidden @xl:block" style={{ color: soft }}>Due</span><span className="text-xs font-semibold"><span className="@xl:hidden">Due </span>{niceDate(inv.due_date)}</span></p>}
          </div>
          {badge && <div className="mt-3">{badge}</div>}
        </div>

        {/* computer only: how to pay sits in the column */}
        <div className="hidden border-t pt-4 @xl:block" style={{ borderColor: rule }}>
          {part("pay", (
            <div>
              <p className="text-[11px] font-semibold" style={{ color: soft }}>{payTitle}</p>
              {payRows}
            </div>
          ))}
        </div>
      </aside>

      <div className="min-w-0 space-y-4 px-6 py-6 @xl:px-7">
        {part("who", (
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold text-muted">Billed to</p>
              {client
                ? <><p className="mt-0.5 truncate text-sm font-semibold" style={display}>{client.name}</p>
                    {(client.email || client.phone) && <p className="truncate text-[11px] text-muted">{client.email || client.phone}</p>}</>
                : <p className="mt-0.5 text-sm font-semibold text-muted">{editing ? "Pick who it is for" : "—"}</p>}
            </div>
            <div className="hidden text-right @xl:block">
              <p className="text-[10px] font-semibold text-muted">{left > 0 && paid > 0 ? "Left to pay" : "Amount due"}</p>
              <p className="mt-0.5 text-[28px]">{amount}</p>
            </div>
            <div className="text-right @xl:hidden">
              <p className="text-[11px] text-muted">Sent</p>
              <p className="text-xs font-semibold">{niceDate(inv.issue_date)}</p>
            </div>
          </div>
        ))}

        {part("what", (
          <div>
            <div className="grid grid-cols-[minmax(0,1fr)_26px_70px] @xl:grid-cols-[minmax(0,1fr)_40px_90px] gap-2 border-b border-line pb-2 text-[10px] font-semibold text-muted">
              <span>What you did</span><span className="text-right">Qty</span><span className="text-right">Amount</span>
            </div>
            {lines.length === 0 ? (
              <p className="py-3 text-xs text-muted">{editing ? "Add what you did in step 2." : "No lines yet."}</p>
            ) : lines.map((i) => (
              <div key={i.id} className="print-keep grid grid-cols-[minmax(0,1fr)_26px_70px] @xl:grid-cols-[minmax(0,1fr)_40px_90px] items-baseline gap-2 border-b border-subtle py-2.5 text-xs last:border-0">
                <span className="min-w-0 break-words">{i.title || "Untitled"}<span className="block text-[10px] text-muted @xl:hidden">{i.qty} × {m(i.price)}</span></span>
                <span className="text-right">{i.qty}</span>
                <span className="text-right font-semibold">{m(i.qty * i.price)}</span>
              </div>
            ))}
          </div>
        ))}

        <div className="print-keep ml-auto w-full space-y-2.5 text-[13px] @xl:max-w-[300px]">
          <Row label="Subtotal" value={m(t.subtotal)} />
          {t.discount > 0 && <Row label="Discount" value={`-${m(t.discount)}`} />}
          {t.tax > 0 && <Row label={`Tax (${inv.tax_percent}%)`} value={m(t.tax)} />}
          <div className="flex items-baseline justify-between gap-4 pt-1">
            <span className="text-[13px] font-semibold">{totalLabel}</span>
            <span className="text-[24px] font-bold leading-none tracking-tight" style={display}>{m(t.total)}</span>
          </div>
          {t.deposit > 0 && t.deposit < t.total && paid < t.deposit && <Row label={`Deposit to pay now (${inv.deposit_percent}%)`} value={m(t.deposit)} strong />}
          {paid > 0 && inv.status !== "paid" && <><Row label="Paid so far" value={m(paid)} /><Row label="Left to pay" value={m(left)} strong /></>}
        </div>

        {inv.note && <p className="whitespace-pre-line text-[11px] leading-relaxed text-muted">{inv.note}</p>}

        {/* phone only: how to pay sits under the bill, in a tinted box */}
        <div className="@xl:hidden">
          {part("pay", (
            <div className="print-keep rounded-xl px-4 py-3" style={{ background: `${look.colour}14` }}>
              <p className="text-[10px] font-semibold" style={{ color: look.colour }}>{payTitle}</p>
              {pay.length === 0 ? (
                <p className="mt-1 text-xs text-muted">{editing ? "Add a way to pay in step 3." : "Ask for payment details."}</p>
              ) : (
                <ul className="mt-1.5 space-y-2">
                  {pay.map((p) => (
                    <li key={p.id} className="flex items-center gap-3">
                      <span className="min-w-0 flex-1">
                        <span className="block text-[11px] text-muted">{p.label || PAY_KINDS.find((k) => k.value === p.kind)?.label}</span>
                        <span className="block break-words text-xs font-semibold">{p.details}</span>
                      </span>
                      {copyable && p.details && <CopyButton text={p.details} label="Copy" className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-ink hover:bg-subtle print:hidden" />}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>

        {footer ?? <p className="pt-1 text-center text-[10px] text-muted">Made with Rink</p>}
      </div>

      {inv.status === "paid" && look.stamp && (
        <span aria-label="Paid" className="pointer-events-none absolute right-8 top-28 -rotate-12 rounded-lg border-4 border-ok px-3 py-1 text-2xl font-black tracking-widest text-ok opacity-80">PAID</span>
      )}
    </article>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className={strong ? "font-semibold" : "text-muted"}>{label}</span>
      <span className={strong ? "font-semibold" : ""}>{value}</span>
    </div>
  );
}
