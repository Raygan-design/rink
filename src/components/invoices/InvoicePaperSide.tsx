"use client";

import { RinkCredit } from "@/components/invoices/RinkCredit";
import type { ReactNode } from "react";
import { CopyButton } from "@/components/CopyButton";
import { FONTS } from "@/lib/font-stacks";
import { amountScale, money, showsColumn, word, niceDate, payCopyText, payLinkHref, payMore, PAY_KINDS, totals, type InvoiceLook, type PayMethod } from "@/lib/invoices";
import { cx, readableOn } from "@/lib/utils";
import type { PaperClient, PaperInvoice, PaperOwner, PaperPart } from "./InvoicePaper";

/*
 * Template 2, "Side panel" (Figma F15 / F15b / F15c: a 760 px invoice with a 268 px column on the left).
 * Two layouts: on a phone the column becomes a header on top (stacked, as in the Figma phone frames);
 * from 448 px wide, or on any laptop-size screen (the editor's preview is narrow there), the column sits on the LEFT.
 * In the column layout every size follows Figma at 760 px and shrinks smoothly below that (clamp + cqw = % of the invoice's width).
 * @md:x lg:x below means "x, once the column is on the left" (written out for the container width and for laptop screens).
 */
export function InvoicePaperSide({
  inv, client, owner, pay, look, paid = 0, highlight = null, onPick, copyable = false, className, badge, totalLabel = "Total", payTitle = "How to pay", hidePay = false, footer,
}: {
  inv: PaperInvoice; client: PaperClient | null; owner: PaperOwner; pay: PayMethod[]; look: InvoiceLook;
  paid?: number; highlight?: PaperPart | null; onPick?: (part: PaperPart, target?: string) => void; copyable?: boolean; className?: string;
  badge?: ReactNode; totalLabel?: string; payTitle?: string; hidePay?: boolean; footer?: ReactNode;
}) {
  const t = totals(inv);
  const m = (n: number) => money(inv.currency, n);
  const display = { fontFamily: FONTS[look.font]?.stack };
  const editing = Boolean(onPick);
  // in the editor, a click on a name, line, amount or way to pay goes to its own box (the editor finds it by this name)
  const tg = (t: string) => (editing ? t : undefined);
  const panel = look.template === "bold" ? look.colour : look.template === "classic" ? "#14130F" : "#FFFFFF";
  const on = look.template === "clean" ? "#14130F" : readableOn(panel);
  const soft = look.template === "clean" ? "#535862" : `${on}D9`; // titles and small labels (Figma: white at 85%)
  const label = look.template === "clean" ? "#535862" : `${on}CC`; // (white at 80%)
  const rule = look.template === "clean" ? "#E9EAEB" : `${on}40`;
  const picture = look.logo || owner.avatar;
  const left = Math.max(0, t.total - paid);
  const lines = inv.items.filter((i) => i.title.trim() || i.price > 0);
  // the "Due in 6 days" pill is drawn by the page; here it is only recoloured to the column (Figma: white on Bold, soft colour on Clean, colour on Classic)
  const pillVars = { "--pill-bg": look.template === "bold" ? "#FFFFFF" : look.template === "classic" ? look.colour : `${look.colour}22`, "--pill-fg": look.template === "classic" ? readableOn(look.colour) : look.colour } as React.CSSProperties;

  const part = (key: PaperPart, children: ReactNode, extra?: string) => editing ? (
    <div data-part={key} role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); onPick?.(key, (e.target as HTMLElement).closest("[data-target]")?.getAttribute("data-target") ?? undefined); }}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick?.(key); } }}
      className={cx("-mx-2 cursor-pointer rounded-xl px-2 py-2 outline-none transition",
        highlight === key ? "ring-2 ring-accent" : "hover:ring-2 hover:ring-accent/30 focus-visible:ring-2 focus-visible:ring-accent/60", extra)}>
      {children}
    </div>
  ) : <div data-part={key} className={extra}>{children}</div>;

  const showQty = showsColumn(look, "qty");
  const showPrice = showsColumn(look, "price");
  const extras = look.columns?.extras ?? [];
  // columns: description, the owner's own extras, Qty, Price, Amount (cqw = % of the invoice's width, so this shrinks with it)
  const gridCols = ["minmax(0,1fr)", ...extras.map(() => "minmax(0,0.6fr)"), showQty && "minmax(clamp(26px,5.3cqw,40px),auto)", showPrice && "auto", "auto"].filter(Boolean).join(" ");
  const amountText = m(left > 0 && paid > 0 ? left : t.total);
  // very long amounts (GH₵50,000,000,000) get smaller steps so they always fit: 0 = normal, 1 = long, 2 = very long
  const big = amountScale(amountText);
  const phoneAmountSize = ["text-[34px]", "text-[26px]", "text-[19px]"][big];
  const sideAmountSize = [
    "text-[28px] @md:text-[clamp(20px,4.47cqw,34px)] lg:text-[clamp(20px,4.47cqw,34px)]",
    "text-[22px] @md:text-[clamp(16px,3.1cqw,24px)] lg:text-[clamp(16px,3.1cqw,24px)]",
    "text-[16px] @md:text-[clamp(13px,2.3cqw,17px)] lg:text-[clamp(13px,2.3cqw,17px)]",
  ][big];
  const totalSize = [
    "text-[22px] @md:text-[clamp(17px,2.9cqw,22px)] lg:text-[clamp(17px,2.9cqw,22px)]",
    "text-[19px] @md:text-[clamp(15px,2.4cqw,19px)] lg:text-[clamp(15px,2.4cqw,19px)]",
    "text-[15px] @md:text-[clamp(13px,1.9cqw,15px)] lg:text-[clamp(13px,1.9cqw,15px)]",
  ][big];
  const amount = (
    <span className="font-bold leading-none tracking-tight [overflow-wrap:anywhere]" style={display}>{amountText}</span>
  );

  const payRows = pay.length === 0 ? (
    <p className="mt-1 text-xs" style={{ color: label }}>{editing ? "Add a way to pay in step 3." : "Ask for payment details."}</p>
  ) : (
    <ul className="mt-3 space-y-3">
      {pay.map((p) => (
        <li key={p.id} data-target={tg(`pay:${p.id}`)} className="flex flex-col items-start gap-1.5">
          <span className="min-w-0 max-w-full">
            <span className="block text-[11px] @md:text-[clamp(9.5px,1.45cqw,11px)] lg:text-[clamp(9.5px,1.45cqw,11px)]" style={{ color: label }}>{p.label || PAY_KINDS.find((k) => k.value === p.kind)?.label}</span>
            <span className="mt-0.5 block whitespace-pre-line text-xs font-semibold [overflow-wrap:anywhere] @md:text-[clamp(10px,1.71cqw,13px)] lg:text-[clamp(10px,1.71cqw,13px)]">{p.details}{payMore(p) && <span className="mt-0.5 block whitespace-pre-line text-[11px] font-normal opacity-70">{payMore(p)}</span>}</span>
          </span>
          {copyable && p.kind === "link" && payLinkHref(p.details) && <a href={payLinkHref(p.details)!} target="_blank" rel="noopener noreferrer" className="hit inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-xs font-semibold text-white hover:brightness-95 print:hidden">Open</a>}
                    {copyable && p.details && <CopyButton text={payCopyText(p.details)} label="Copy" className="hit inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-black/10 px-2.5 py-1.5 text-current hover:bg-black/15 print:hidden" />}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="@container">
    <article data-many={lines.length > 10 ? "true" : undefined} className={cx("relative overflow-hidden rounded-[20px] bg-white text-ink shadow-[0_14px_36px_rgba(20,19,15,0.1)] @md:grid lg:grid @md:grid-cols-[minmax(128px,min(35.3%,268px))_minmax(0,1fr)] lg:grid-cols-[minmax(128px,min(35.3%,268px))_minmax(0,1fr)]", className)}>
      {/* the column (a header on a phone) */}
      <aside className="flex flex-col gap-4 px-6 py-6 @md:gap-[clamp(14px,3.16cqw,24px)] lg:gap-[clamp(14px,3.16cqw,24px)] @md:px-[clamp(14px,3.42cqw,26px)] lg:px-[clamp(14px,3.42cqw,26px)] @md:py-[clamp(18px,3.95cqw,30px)] lg:py-[clamp(18px,3.95cqw,30px)]"
        style={{ background: panel, color: on, borderRight: look.template === "classic" ? `4px solid ${look.colour}` : look.template === "clean" ? `1px solid ${rule}` : undefined }}>
        <div>
          {picture
             
            ? <img src={picture} alt="" className="h-11 w-11 rounded-full bg-white object-cover @md:h-[clamp(34px,6.05cqw,46px)] lg:h-[clamp(34px,6.05cqw,46px)] @md:w-[clamp(34px,6.05cqw,46px)] lg:w-[clamp(34px,6.05cqw,46px)]" />
            : <span className="grid h-11 w-11 place-items-center rounded-full text-base font-bold @md:h-[clamp(34px,6.05cqw,46px)] lg:h-[clamp(34px,6.05cqw,46px)] @md:w-[clamp(34px,6.05cqw,46px)] lg:w-[clamp(34px,6.05cqw,46px)] @md:text-[clamp(14px,2.5cqw,19px)] lg:text-[clamp(14px,2.5cqw,19px)]"
                style={{ ...display, background: look.template === "bold" ? "#FFFFFF" : look.colour, color: look.template === "bold" ? look.colour : readableOn(look.colour) }}>
                {(owner.name || "?").slice(0, 1).toUpperCase()}
              </span>}
          <p className="mt-3 line-clamp-2 break-words text-[17px] font-bold leading-tight tracking-tight @md:text-[clamp(14px,2.63cqw,20px)] lg:text-[clamp(14px,2.63cqw,20px)]" style={display}>{owner.name}</p>
          {owner.tagline && <p className="mt-[3px] line-clamp-2 break-words text-[11px] @md:text-[clamp(10px,1.58cqw,12px)] lg:text-[clamp(10px,1.58cqw,12px)]" style={{ color: soft }}>{owner.tagline}</p>}
        </div>

        <div className="border-t pt-4 @md:pt-[clamp(14px,3.16cqw,24px)] lg:pt-[clamp(14px,3.16cqw,24px)]" style={{ borderColor: rule }}>
          {part("who", (
            <div>
          <div className="flex items-baseline justify-between gap-3 @md:block lg:block">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em]" style={{ color: soft }}>{word(look, "doc")}</p>
            <p className="break-all text-[15px] font-bold @md:mt-1 lg:mt-1 @md:text-[clamp(13px,2.37cqw,18px)] lg:text-[clamp(13px,2.37cqw,18px)]" style={display}>{inv.number}</p>
          </div>
          {/* phone only: the amount due sits in the header */}
          <div className="mt-3 @md:hidden lg:hidden">
            <p className="text-[11px]" style={{ color: label }}>Amount due</p>
            <p className={cx("mt-0.5", phoneAmountSize)}>{amount}</p>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] @md:block lg:block @md:mt-[clamp(14px,3.16cqw,24px)] lg:mt-[clamp(14px,3.16cqw,24px)] @md:space-y-[clamp(14px,3.16cqw,24px)] lg:space-y-[clamp(14px,3.16cqw,24px)]">
            <p className="hidden @md:block lg:block"><span className="block text-[11px] font-medium @md:text-[clamp(9.5px,1.45cqw,11px)] lg:text-[clamp(9.5px,1.45cqw,11px)]" style={{ color: label }}>{inv.status === "draft" ? "Date" : "Sent"}</span><span className="mt-0.5 block text-xs font-semibold @md:text-[clamp(11px,1.84cqw,14px)] lg:text-[clamp(11px,1.84cqw,14px)]">{niceDate(inv.issue_date)}</span></p>
            {inv.due_date && <p><span className="hidden text-[11px] font-medium @md:block lg:block @md:text-[clamp(9.5px,1.45cqw,11px)] lg:text-[clamp(9.5px,1.45cqw,11px)]" style={{ color: label }}>Due</span><span className="text-xs font-semibold @md:mt-0.5 lg:mt-0.5 @md:block lg:block @md:text-[clamp(11px,1.84cqw,14px)] lg:text-[clamp(11px,1.84cqw,14px)]"><span className="@md:hidden lg:hidden">Due </span>{niceDate(inv.due_date)}</span></p>}
          </div>
          {badge && <div className="mt-3 @md:mt-[clamp(14px,3.16cqw,24px)] lg:mt-[clamp(14px,3.16cqw,24px)] [&>span]:!mt-0 [&>span]:!bg-[var(--pill-bg)] [&>span]:!text-[var(--pill-fg)]" style={pillVars}>{badge}</div>}
            </div>
          ))}
        </div>

        {/* computer only: how to pay sits in the column */}
        <div className="hidden border-t pt-4 @md:block lg:block @md:pt-[clamp(14px,3.16cqw,24px)] lg:pt-[clamp(14px,3.16cqw,24px)]" style={{ borderColor: rule }}>
          {!hidePay && part("pay", (
            <div>
              <p className="text-[11px] font-semibold @md:text-[clamp(9.5px,1.45cqw,11px)] lg:text-[clamp(9.5px,1.45cqw,11px)]" style={{ color: soft }}>{payTitle}</p>
              {payRows}
            </div>
          ))}
        </div>
      </aside>

      <div className="min-w-0 space-y-4 px-6 py-6 @md:space-y-0 lg:space-y-0 @md:flex lg:flex @md:flex-col lg:flex-col @md:gap-[clamp(12px,2.9cqw,22px)] lg:gap-[clamp(12px,2.9cqw,22px)] @md:px-[clamp(14px,4.2cqw,32px)] lg:px-[clamp(14px,4.2cqw,32px)] @md:pt-[clamp(18px,3.95cqw,30px)] lg:pt-[clamp(18px,3.95cqw,30px)] @md:pb-[clamp(16px,3.42cqw,26px)] lg:pb-[clamp(16px,3.42cqw,26px)]">
        {part("who", (
          <div className="flex flex-wrap items-start gap-3 @md:flex-nowrap lg:flex-nowrap">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold text-muted @md:text-[clamp(9.5px,1.45cqw,11px)] lg:text-[clamp(9.5px,1.45cqw,11px)] @md:font-medium lg:font-medium">{word(look, "billedTo")}</p>
              {client
                ? <><p data-target={tg("client")} className="mt-0.5 line-clamp-2 break-words text-sm font-semibold @md:text-[clamp(12px,2.1cqw,16px)] lg:text-[clamp(12px,2.1cqw,16px)]" style={display}>{client.name}</p>
                    {(client.email || client.phone) && <p data-target={tg("client")} className="break-all text-[11px] text-muted @md:text-[clamp(10px,1.58cqw,12px)] lg:text-[clamp(10px,1.58cqw,12px)]">{client.email || client.phone}</p>}</>
                : <p className="mt-0.5 text-sm font-semibold text-muted">{editing ? "Pick who it is for" : "—"}</p>}
            </div>
            <div className="hidden text-right @md:block lg:block @md:max-w-[62%] lg:max-w-[62%] @md:shrink-0 lg:shrink-0">
              <p className="text-[10px] font-semibold text-muted @md:text-[clamp(9.5px,1.45cqw,11px)] lg:text-[clamp(9.5px,1.45cqw,11px)] @md:font-medium lg:font-medium">{left > 0 && paid > 0 ? "Left to pay" : "Amount due"}</p>
              <p className={cx("mt-0.5 @md:leading-[1.12] lg:leading-[1.12]", sideAmountSize)}>{amount}</p>
            </div>
            <div className="text-right @md:hidden lg:hidden">
              <p className="text-[11px] text-muted">{inv.status === "draft" ? "Date" : "Sent"}</p>
              <p className="text-xs font-semibold">{niceDate(inv.issue_date)}</p>
            </div>
          </div>
        ))}

        {part("what", (
          <div className="grid gap-x-2 @md:gap-x-[clamp(6px,1.58cqw,12px)] lg:gap-x-[clamp(6px,1.58cqw,12px)]" style={{ gridTemplateColumns: gridCols }}>
            <div className="col-span-full grid grid-cols-subgrid border-b border-line pb-2 text-[10px] font-semibold text-muted @md:text-[clamp(9.5px,1.45cqw,11px)] lg:text-[clamp(9.5px,1.45cqw,11px)]">
              <span>{word(look, "item")}</span>{extras.map((x) => <span key={x.id} className="min-w-0 [overflow-wrap:anywhere]">{x.name || "Column"}</span>)}{showQty && <span className="text-right">{word(look, "qty")}</span>}{showPrice && <span className="text-right">{word(look, "price")}</span>}<span className="min-w-[70px] text-right @md:min-w-[clamp(56px,10.5cqw,80px)] lg:min-w-[clamp(56px,10.5cqw,80px)]">{word(look, "amount")}</span>
            </div>
            {lines.length === 0 ? (
              <p className="col-span-full py-3 text-xs text-muted">{editing ? "Add what you did in step 2." : "No lines yet."}</p>
            ) : lines.map((i) => (
              <div key={i.id} className="print-keep col-span-full grid grid-cols-subgrid items-baseline border-b border-line py-2.5 text-xs @md:items-center lg:items-center @md:py-[clamp(7px,1.45cqw,11px)] lg:py-[clamp(7px,1.45cqw,11px)] @md:text-[clamp(11px,1.71cqw,13px)] lg:text-[clamp(11px,1.71cqw,13px)]">
                <span data-target={tg(`line:${i.id}:title`)} className="min-w-0 whitespace-pre-line [overflow-wrap:anywhere]">{i.title || "Untitled"}{showQty && !showPrice && <span className="block text-[10px] text-muted @md:hidden lg:hidden">{i.qty} × {m(i.price)}</span>}</span>
                {extras.map((x) => <span key={x.id} data-target={tg(`line:${i.id}:extra:${x.id}`)} className="min-w-0 text-muted [overflow-wrap:anywhere]">{i.extra?.[x.id] ?? ""}</span>)}
                {showQty && <span data-target={tg(`line:${i.id}:qty`)} className="text-right">{i.qty}</span>}
                {showPrice && <span data-target={tg(`line:${i.id}:price`)} className="whitespace-nowrap text-right">{m(i.price)}</span>}
                <span data-target={tg(`line:${i.id}:price`)} className="whitespace-nowrap text-right font-semibold">{m(i.qty * i.price)}</span>
              </div>
            ))}
          </div>
        ))}

        {part("what", (
        <div className="print-keep mt-1 flex w-full flex-col items-end gap-2 @md:mt-0 lg:mt-0 @md:gap-2 lg:gap-2">
            <Row label={word(look, "subtotal")} value={m(t.subtotal)} />
            {t.discount > 0 && <Row label={inv.discount_percent ? `Discount (${inv.discount_percent}%)` : "Discount"} value={`-${m(t.discount)}`} />}
            {t.tax > 0 && <Row label={`Tax (${inv.tax_percent}%)`} value={m(t.tax)} />}
            <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1">
              <span className="text-[13px] font-semibold">{look.labels?.total ? word(look, "total") : totalLabel}</span>
              <span className={cx("font-bold leading-none tracking-tight [overflow-wrap:anywhere]", totalSize)} style={display}>{m(t.total)}</span>
            </div>
            {t.deposit > 0 && t.deposit < t.total && paid < t.deposit && <Row label={`Deposit to pay now (${inv.deposit_percent}%)`} value={m(t.deposit)} strong />}
            {paid > 0 && inv.status !== "paid" && <><Row label="Paid so far" value={m(paid)} /><Row label="Left to pay" value={m(left)} strong /></>}
          </div>
        ))}

        {inv.note && part("pay", <p data-target={tg("note")} className="whitespace-pre-line text-xs leading-[18px] text-muted [overflow-wrap:anywhere]">{inv.note}</p>)}

        {/* phone only: how to pay sits under the bill, in a tinted box */}
        <div className="@md:hidden lg:hidden">
          {!hidePay && part("pay", (
            <div className="print-keep rounded-xl px-4 py-3" style={{ background: `${look.colour}14` }}>
              <p className="text-[10px] font-semibold" style={{ color: look.colour }}>{payTitle}</p>
              {pay.length === 0 ? (
                <p className="mt-1 text-xs text-muted">{editing ? "Add a way to pay in step 3." : "Ask for payment details."}</p>
              ) : (
                <ul className="mt-1.5 space-y-2">
                  {pay.map((p) => (
                    <li key={p.id} data-target={tg(`pay:${p.id}`)} className="flex items-center gap-3">
                      <span className="min-w-0 flex-1">
                        <span className="block text-[11px] text-muted">{p.label || PAY_KINDS.find((k) => k.value === p.kind)?.label}</span>
                        <span className="block whitespace-pre-line text-xs font-semibold [overflow-wrap:anywhere]">{p.details}{payMore(p) && <span className="mt-0.5 block whitespace-pre-line text-[11px] font-normal opacity-70">{payMore(p)}</span>}</span>
                      </span>
                      {copyable && p.kind === "link" && payLinkHref(p.details) && <a href={payLinkHref(p.details)!} target="_blank" rel="noopener noreferrer" className="hit inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-xs font-semibold text-white hover:brightness-95 print:hidden">Open</a>}
                    {copyable && p.details && <CopyButton text={payCopyText(p.details)} label="Copy" className="hit inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-ink hover:bg-subtle print:hidden" />}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>

        {footer ?? (look.credit === false ? null : <RinkCredit />)}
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
    <div className="flex items-baseline gap-6 text-xs">
      <span className={cx("min-w-0", strong ? "font-semibold" : "text-muted")}>{label}</span>
      <span className="shrink-0 whitespace-nowrap text-right font-semibold">{value}</span>
    </div>
  );
}
