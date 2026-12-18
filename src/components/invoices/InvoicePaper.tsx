"use client";

import { RinkCredit } from "@/components/invoices/RinkCredit";
import type { ReactNode } from "react";
import { CopyButton } from "@/components/CopyButton";
import { FONTS } from "@/lib/font-stacks";
import {
  amountScale, money, showsColumn, word, niceDate, payCopyText, payLinkHref, payMore, PAY_KINDS, totals, type InvoiceItem, type InvoiceLook, type InvoiceStatus, type PayMethod,
} from "@/lib/invoices";
import type { Currency } from "@/lib/currency";
import { cx, readableOn } from "@/lib/utils";
import { InvoicePaperSide } from "./InvoicePaperSide";

export type PaperPart = "who" | "what" | "pay";

export interface PaperInvoice {
  number: string;
  currency: Currency;
  issue_date: string;
  due_date: string | null;
  items: InvoiceItem[];
  discount: number;
  discount_percent?: number;
  tax_percent: number;
  deposit_percent: number;
  note: string;
  status: InvoiceStatus;
}
export interface PaperOwner { name: string; tagline: string; avatar: string | null }
export interface PaperClient { name: string; email: string; phone: string }

/** "Draft" across the invoice (muted ink, low opacity): a draft is not something to hand to a client, so every preview says so. Goes away once it is sent. */
export function DraftStamp() {
  return (
    <span aria-hidden data-testid="draft-stamp" className="pointer-events-none absolute inset-0 z-10 flex select-none items-center justify-center overflow-hidden">
      <span className="-rotate-[24deg] rounded-2xl border-[7px] border-[#535862]/25 px-7 py-1 font-display text-[88px] font-extrabold uppercase leading-none tracking-[0.12em] text-[#535862]/25 max-[420px]:text-[64px]">Draft</span>
    </span>
  );
}

/** The invoice itself, as the client sees it; a draft carries the Draft stamp. */
export function InvoicePaper(props: Parameters<typeof InvoicePaperBody>[0]) {
  if (props.inv.status !== "draft") return <InvoicePaperBody {...props} />;
  return <div className="relative"><InvoicePaperBody {...props} /><DraftStamp /></div>;
}

/**
 * The invoice itself, as the client sees it. The editor passes onPick so each
 * part can be clicked to change it, the same way the page editor works.
 */
function InvoicePaperBody({
  inv, client, owner, pay, look, paid = 0, highlight = null, onPick, copyable = false, className, badge, totalLabel = "Total", payTitle = "How to pay", hidePay = false, footer,
}: {
  inv: PaperInvoice; client: PaperClient | null; owner: PaperOwner; pay: PayMethod[]; look: InvoiceLook;
  paid?: number; highlight?: PaperPart | null; onPick?: (part: PaperPart, target?: string) => void; copyable?: boolean; className?: string;
  /** the client's copy (Figma F10): a pill under the number, e.g. "Due in 6 days" */
  badge?: ReactNode;
  totalLabel?: string;
  payTitle?: string;
  /** a paid or cancelled invoice has nothing left to pay: leave the "How to pay" box out */
  hidePay?: boolean;
  /** the client's copy: the buttons and small print, inside the invoice */
  footer?: ReactNode;
}) {
  // template 2: its own file, so the Band layout below stays exactly as it was
  if (look.layout === "side") return <InvoicePaperSide {...{ inv, client, owner, pay, look, paid, highlight, onPick, copyable, className, badge, totalLabel, payTitle, hidePay, footer }} />;
  const t = totals(inv);
  const m = (n: number) => money(inv.currency, n);
  const display = { fontFamily: FONTS[look.font]?.stack };
  const band = look.template === "bold" ? look.colour : look.template === "classic" ? "#14130F" : "#FFFFFF";
  const onBand = look.template === "clean" ? "#14130F" : readableOn(band);
  const accent = look.template === "classic" ? look.colour : look.template === "clean" ? look.colour : onBand;
  const picture = look.logo || owner.avatar;
  const left = Math.max(0, t.total - paid);
  const lines = inv.items.filter((i) => i.title.trim() || i.price > 0);
  const editing = Boolean(onPick);
  // the Price column always stays. Long money gets smaller type; only an extreme one (GH₵100,000,000.00 and up) moves the price under the words
  const widest = Math.max(0, ...lines.flatMap((i) => [m(i.price).length, m(i.qty * i.price).length]));
  const showQty = showsColumn(look, "qty");
  const showPrice = showsColumn(look, "price");
  const extras = look.columns?.extras ?? [];
  const longMoney = showPrice && widest > 15;
  const moneySize = widest > 12 ? "text-[10px]" : widest > 9 ? "text-[11px]" : "";
  // the table's columns: description, the owner's own extra columns, Qty, Price, Amount (Qty, Price and the extras are the owner's choice)
  const gridCols = ["minmax(0,1fr)", ...extras.map(() => "minmax(0,0.6fr)"), showQty && "minmax(26px,auto)", showPrice && !longMoney && "auto", "auto"].filter(Boolean).join(" ");
  const totalText = m(t.total);
  const totalSize = ["text-[28px]", "text-[22px]", "text-[17px]"][amountScale(totalText)];
  // in the editor, a click on a name, line, amount or way to pay goes to its own box (the editor finds it by this name)
  const tg = (t: string) => (editing ? t : undefined);

  const part = (key: PaperPart, children: ReactNode, extra?: string) => editing ? (
    <div data-part={key} role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); onPick?.(key, (e.target as HTMLElement).closest("[data-target]")?.getAttribute("data-target") ?? undefined); }}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick?.(key); } }}
      className={cx("-mx-2 cursor-pointer rounded-xl px-2 py-2 outline-none transition",
        highlight === key ? "ring-2 ring-accent" : "hover:ring-2 hover:ring-accent/30 focus-visible:ring-2 focus-visible:ring-accent/60", extra)}>
      {children}
    </div>
  ) : <div data-part={key} className={extra}>{children}</div>;

  return (
    <article className={cx("relative overflow-hidden rounded-2xl bg-white text-ink shadow-[0_10px_28px_rgba(0,0,0,0.12)]", className)}>
      {/* header */}
      <header className="flex items-center gap-3 px-6 py-5 sm:px-7" style={{ background: band, color: onBand, borderTop: look.template === "clean" ? `5px solid ${look.colour}` : undefined }}>
        {picture
           
          ? <img src={picture} alt="" className="h-10 w-10 shrink-0 rounded-full bg-white object-cover" />
          : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-base font-bold"
              style={{ ...display, background: look.template === "clean" ? look.colour : "#FFFFFF", color: look.template === "clean" ? readableOn(look.colour) : look.template === "classic" ? "#14130F" : look.colour }}>
              {(owner.name || "?").slice(0, 1).toUpperCase()}
            </span>}
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 break-words text-[17px] font-bold leading-tight tracking-tight" style={display}>{owner.name}</p>
          {owner.tagline && <p className="line-clamp-2 break-words text-[11px] opacity-80">{owner.tagline}</p>}
        </div>
        <div className="max-w-[55%] shrink-0 text-right">
          <p className="text-[10px] font-semibold uppercase tracking-[0.08em] opacity-80">{word(look, "doc")}</p>
          <p className="break-all text-[15px] font-bold" style={{ ...display, color: accent }}>{inv.number}</p>
          {badge}
        </div>
      </header>

      <div className="space-y-4 px-6 py-5 sm:px-7">
        {part("who", (
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold text-muted">{word(look, "billedTo")}</p>
              {client
                ? <><p data-target={tg("client")} className="mt-0.5 line-clamp-2 break-words text-sm font-semibold">{client.name}</p>
                    {(client.email || client.phone) && <p data-target={tg("client")} className="break-all text-[11px] text-muted">{client.email || client.phone}</p>}</>
                : <p className="mt-0.5 text-sm font-semibold text-muted">{editing ? "Pick who it is for" : "—"}</p>}
            </div>
            <div className="text-right">
              <p className="text-[11px] text-muted">{inv.status === "draft" ? "Date" : "Sent"} {niceDate(inv.issue_date)}</p>
              {inv.due_date && <p className="text-xs font-semibold">Due {niceDate(inv.due_date)}</p>}
            </div>
          </div>
        ))}

        {part("what", (
          <div className="grid gap-x-2" style={{ gridTemplateColumns: gridCols }}>
            <div className="col-span-full grid grid-cols-subgrid border-b border-line pb-2 text-[10px] font-semibold text-muted">
              <span>{word(look, "item")}</span>{extras.map((x) => <span key={x.id} className="min-w-0 [overflow-wrap:anywhere]">{x.name || "Column"}</span>)}{showQty && <span className="text-right">{word(look, "qty")}</span>}{showPrice && !longMoney && <span className="text-right">{word(look, "price")}</span>}<span className="text-right">{word(look, "amount")}</span>
            </div>
            {lines.length === 0 ? (
              <p className="col-span-full py-3 text-xs text-muted">{editing ? "Add what you did in step 2." : "No lines yet."}</p>
            ) : lines.map((i) => (
              <div key={i.id} className="print-keep col-span-full grid grid-cols-subgrid items-baseline border-b border-subtle py-2 text-xs last:border-0">
                <span data-target={tg(`line:${i.id}:title`)} className="min-w-0 whitespace-pre-line [overflow-wrap:anywhere]">{i.title || "Untitled"}{longMoney && <span data-target={tg(`line:${i.id}:price`)} className="block text-[10px] text-muted">{m(i.price)} each</span>}</span>
                {extras.map((x) => <span key={x.id} data-target={tg(`line:${i.id}:extra:${x.id}`)} className="min-w-0 text-muted [overflow-wrap:anywhere]">{i.extra?.[x.id] ?? ""}</span>)}
                {showQty && <span data-target={tg(`line:${i.id}:qty`)} className="whitespace-nowrap text-right">{i.qty}</span>}
                {showPrice && !longMoney && <span data-target={tg(`line:${i.id}:price`)} className={cx("whitespace-nowrap text-right", moneySize)}>{m(i.price)}</span>}
                <span data-target={tg(`line:${i.id}:price`)} className={cx("whitespace-nowrap text-right font-semibold", moneySize)}>{m(i.qty * i.price)}</span>
              </div>
            ))}
          </div>
        ))}

        {/* the sums sit in their own box: small lines on top, then the amount to pay big on its own row */}
        {part("what", (
        <div className="print-keep ml-auto w-full rounded-2xl border border-line bg-app text-[13px] sm:max-w-[330px]">
            <div className="space-y-2.5 px-4 py-3.5">
              <Row label={word(look, "subtotal")} value={m(t.subtotal)} />
              {t.discount > 0 && <Row label={inv.discount_percent ? `Discount (${inv.discount_percent}%)` : "Discount"} value={`-${m(t.discount)}`} />}
              {t.tax > 0 && <Row label={`Tax (${inv.tax_percent}%)`} value={m(t.tax)} />}
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-line px-4 py-3.5">
              <span className="shrink-0 text-[13px] font-semibold">{look.labels?.total ? word(look, "total") : totalLabel}</span>
              <span className={cx("min-w-0 font-bold leading-none tracking-tight [overflow-wrap:anywhere]", totalSize)} style={display}>{totalText}</span>
            </div>
            {((t.deposit > 0 && t.deposit < t.total && paid < t.deposit) || (paid > 0 && inv.status !== "paid")) && (
              <div className="space-y-2.5 border-t border-line px-4 py-3.5">
                {t.deposit > 0 && t.deposit < t.total && paid < t.deposit && <Row label={`Deposit to pay now (${inv.deposit_percent}%)`} value={m(t.deposit)} strong />}
                {paid > 0 && inv.status !== "paid" && <><Row label="Paid so far" value={m(paid)} /><Row label="Left to pay" value={m(left)} strong /></>}
              </div>
            )}
          </div>
        ), "mt-1")}

        {!hidePay && part("pay", (
          <div className="print-keep rounded-xl bg-app px-4 py-3">
            <p className="text-[10px] font-semibold text-muted">{payTitle}</p>
            {pay.length === 0 ? (
              <p className="mt-1 text-xs text-muted">{editing ? "Add a way to pay in step 3." : "Ask for payment details."}</p>
            ) : (
              <ul className={cx("mt-1.5", copyable ? "space-y-2" : "space-y-1")}>
                {pay.map((p) => (
                  <li key={p.id} data-target={tg(`pay:${p.id}`)} className={cx("flex items-center gap-3", copyable && "rounded-lg bg-white px-3 py-2")}>
                    {/* the invoice: name on the left, number on the right (Figma F3); the client's copy: stacked, with Copy */}
                    <span className={cx("min-w-0 flex-1", !copyable && "flex flex-wrap items-baseline justify-between gap-x-3")}>
                      <span className="block text-[11px] text-muted">{p.label || PAY_KINDS.find((k) => k.value === p.kind)?.label}</span>
                      <span className="block whitespace-pre-line text-xs font-semibold [overflow-wrap:anywhere]">{p.details}{payMore(p) && <span className="mt-0.5 block whitespace-pre-line text-[11px] font-normal opacity-70">{payMore(p)}</span>}</span>
                    </span>
                    {copyable && p.kind === "link" && payLinkHref(p.details) && <a href={payLinkHref(p.details)!} target="_blank" rel="noopener noreferrer" className="hit inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-xs font-semibold text-white hover:brightness-95 print:hidden">Open</a>}
                    {copyable && p.details && <CopyButton text={payCopyText(p.details)} label="Copy" className="hit inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-app px-2.5 py-1.5 text-ink hover:bg-subtle print:hidden" />}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}

        {inv.note && part("pay", <p data-target={tg("note")} className="whitespace-pre-line text-[11px] leading-relaxed text-muted [overflow-wrap:anywhere]">{inv.note}</p>)}
        {footer ?? (look.credit === false ? null : <RinkCredit />)}
      </div>

      {inv.status === "paid" && look.stamp && (
        <span aria-label="Paid" className="pointer-events-none absolute right-8 top-28 -rotate-12 rounded-lg border-4 border-ok px-3 py-1 text-2xl font-black tracking-widest text-ok opacity-80">PAID</span>
      )}
    </article>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className={cx("min-w-0", strong ? "font-semibold" : "text-muted")}>{label}</span>
      <span className={cx("shrink-0 whitespace-nowrap text-right", strong && "font-semibold")}>{value}</span>
    </div>
  );
}
