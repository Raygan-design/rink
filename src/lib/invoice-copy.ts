/** Plain words for the invoice rules that follow from a person's plan (see PLAN-GATES.md). One place, so the screens and the server say the same thing. */

/** A sent invoice cannot be given to another client or another number (that would make "10 a month" mean "10 new ones a month"). */
export const SENT_STAYS = "A sent invoice stays with its client. Make a new invoice instead.";
/** Free people keep everything they made, but cannot send. */
export const SEND_NEEDS_PLAN = "Sending needs Starter or Pro. Everything you made is still here.";
/** "Back to draft" is gone: a sent invoice stays sent (cancel it if it went out by mistake). */
export const UNSEND_GONE = "A sent invoice stays sent. If it went out by mistake, cancel it and make a new one.";
/** Deleting does not give the month's slot back (except an untouched draft). */
export const SLOT_NOT_BACK = "Deleting an invoice does not give the slot back.";
/** Starter at the cap who made more than the cap earlier this month (they were on Pro). */
export const proMonthLine = (made: number, resets: string) => `You made ${made} invoices this month on Pro. New ones start again on ${resets}.`;
/** Saved templates on Starter. */
export const TEMPLATE_FULL = "Your Starter plan keeps 1 template. Update it, or upgrade to Pro for unlimited.";

/** When the "nearly used up" nudge starts: three quarters of the limit, rounded up. 8 of 10 invoices, 3 of 4 forms. */
export const nearAt = (max: number) => Math.ceil(max * 0.75);

/** What "Remove client" says: how many invoices are affected, and that they keep who they were for (the details are copied onto each sent invoice). */
export function removeBody(total: number, drafts = 0): string {
  if (total === 0) return "They have no invoices, so nothing else changes.";
  const sent = total - drafts;
  return [
    `${total === 1 ? "Their 1 invoice stays." : `Their ${total} invoices stay.`}`,
    sent > 0 ? `${sent === 1 ? "The sent one keeps" : "Sent ones keep"} the name, email and phone ${sent === 1 ? "it" : "they"} went out with.` : "",
    drafts > 0 ? `${drafts === 1 ? "The draft goes" : "Drafts go"} back to “No client yet”.` : "",
  ].filter(Boolean).join(" ");
}

