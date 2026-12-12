import Link from "next/link";
import { BellRing } from "lucide-react";
import { clearSaysPaid } from "@/app/dashboard/invoices/actions";
import { MarkPaidButton } from "@/components/invoices/MarkPaid";
import type { Currency } from "@/lib/currency";
import { money, niceDate } from "@/lib/invoices";

export interface SaysPaid { id: string; number: string; client: string; amount: string; at: string; left: number; currency: Currency; href: string; /** what the client said they sent, and their reference (both optional) */ claimAmount?: number | null; claimRef?: string }

/**
 * Sits at the top of Invoices when a client has tapped "I have paid this".
 * Rink can't see their bank, so the owner checks and records it.
 */
export function SaysPaidNotice({ rows, demo, back }: { rows: SaysPaid[]; demo?: boolean; back?: string }) {
  if (rows.length === 0) return null;
  return (
    <section role="status" className="overflow-hidden rounded-2xl border border-ok bg-ok-soft">
      <p className="flex items-center gap-2 px-4 pt-3.5 text-[13px] font-semibold text-ok-ink md:px-5">
        <BellRing size={15} />
        {rows.length === 1 ? "Someone says they have paid you" : `${rows.length} people say they have paid you`}
      </p>
      <ul className="divide-y divide-ok/15 px-4 pb-1 md:px-5">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
            <span className="min-w-[180px] flex-1">
              <Link href={r.href} className="hit block text-sm font-semibold text-ink hover:underline">
                {r.client || "Your client"} · {r.amount}
              </Link>
              <span className="block text-xs text-ok-ink">{r.number} · your client says they paid{r.claimAmount ? ` ${money(r.currency, r.claimAmount)}` : ""} on {niceDate(r.at)}{r.claimRef ? ` · reference “${r.claimRef}”` : ""}. Check it landed, then record it.</span>
            </span>
            {r.left > 0 && (
              <MarkPaidButton demo={demo} info={{ id: r.id, number: r.number, client: r.client, currency: r.currency, left: r.left, claimAmount: r.claimAmount, claimRef: r.claimRef }}
                className="hit inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[10px] bg-ok px-3 py-2 text-xs font-semibold text-white hover:brightness-95">
                Record the payment
              </MarkPaidButton>
            )}
            {demo ? (
              <span className="hit shrink-0 whitespace-nowrap rounded-[10px] px-2.5 py-2 text-xs font-semibold text-ok-ink">Not yet</span>
            ) : (
              <form action={clearSaysPaid}>
                <input type="hidden" name="id" value={r.id} />
                {back && <input type="hidden" name="back" value={back} />}
                <button className="hit shrink-0 whitespace-nowrap rounded-[10px] px-2.5 py-2 text-xs font-semibold text-ok-ink hover:bg-ok/10">Not yet</button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
