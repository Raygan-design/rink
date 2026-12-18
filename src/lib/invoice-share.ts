import { dueText, money, totals, type InvoiceRow } from "@/lib/invoices";

/**
 * The words that show when an invoice link is pasted into WhatsApp or email.
 *
 * It names the person who sent it, what the work was and how much, because a
 * link with no preview looks like spam. It never names the client, so the
 * preview gives nothing away if the link is pasted somewhere else.
 */
export function shareText(inv: Pick<InvoiceRow, "number" | "currency" | "items" | "discount" | "discount_percent" | "tax_percent" | "deposit_percent" | "status" | "due_date" | "paid_at" | "cancelled_at">, owner: string, today?: string) {
  const amount = money(inv.currency, totals(inv).total);
  const lines = inv.items.filter((i) => i.title.trim());
  const what = lines.length
    ? `${lines[0].title.trim()}${lines.length > 1 ? ` and ${lines.length - 1} more` : ""}`
    : "";
  const when = inv.status === "paid" ? "Paid in full" : inv.status === "cancelled" ? "Cancelled" : dueText(inv, today);
  return {
    title: `Invoice ${inv.number} from ${owner} · ${amount}`,
    description: [what, when, "Open it to see how to pay."].filter(Boolean).join(" · "),
    amount,
    what,
    when,
  };
}
