"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dialog } from "@/components/Dialog";

/**
 * "Edit" for an invoice. A paid one asks first: changing the lines or the amount afterwards changes what
 * you were paid for, and can turn it back into "not fully paid". Anything else goes straight to the editor.
 */
export function EditInvoiceLink({ href, number, paid, className, children, label, title }: {
  href: string; number: string; paid: boolean; className?: string; children: ReactNode; label?: string; title?: string;
}) {
  const [ask, setAsk] = useState(false);
  const router = useRouter();
  if (!paid) return <Link href={href} aria-label={label} title={title} className={className}>{children}</Link>;
  return (
    <>
      <button type="button" aria-label={label} title={title} onClick={() => setAsk(true)} className={className}>{children}</button>
      <Dialog open={ask} onClose={() => setAsk(false)} title={`${number} is already paid`} width={440}>
        <p className="text-sm leading-[22px] text-muted">Once money is recorded, the lines and the amount are locked, so your records always match what you were paid. You can still open it to change the note or the way to pay. To change the amount, first undo the payment with “Mark as not paid” on the invoice page.</p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => setAsk(false)} className="min-h-12 rounded-xl px-4 text-sm font-semibold text-muted hover:bg-app hover:text-ink">Leave it as it is</button>
          <button type="button" onClick={() => { setAsk(false); router.push(href); }} className="min-h-12 rounded-xl bg-ink px-6 text-sm font-semibold text-white">Open it</button>
        </div>
      </Dialog>
    </>
  );
}
