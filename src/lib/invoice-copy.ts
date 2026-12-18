/** Plain words for the invoice rules that follow from a person's plan (see PLAN-GATES.md). One place, so the screens and the server say the same thing. */

/** A sent invoice cannot be given to another client or another number (that would make "10 a month" mean "10 new ones a month"). */
export const SENT_STAYS = "A sent invoice stays with its client. Make a new invoice instead.";
/** Free people keep everything they made, but cannot send. */
export const SEND_NEEDS_PLAN = "Sending needs Starter or Pro. Everything you made is still here.";
/** "Back to draft" is gone: a sent invoice stays sent (cancel it if it went out by mistake). */
export const UNSEND_GONE = "A sent invoice stays sent. If it went out by mistake, cancel it and make a new one.";
/** Deleting a sent invoice does not give its slot back. */
export const SLOT_NOT_BACK = "Deleting a sent invoice does not give the slot back.";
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


/** Amounts can't change once money is recorded (what was paid must not be rewritten quietly). The way out: undo the payment first. */
export const amountsLocked = (paid: string) => `This invoice already has money recorded (${paid} paid), so its amounts can’t change. You can undo the payment and then change them, or leave this invoice as it is and make a new one.`;
export const AMOUNTS_CANCELLED = "This invoice is cancelled, so its amounts can’t change. Open it again first.";
/** A sent invoice that is still being edited: the client sees every change. */
export const EDIT_SENT_NOTE = (client: string) => `This invoice has been sent. Changing the items changes what ${client || "your client"} sees and what is still owed.`;
export const EDIT_PAID_NOTE = (paid: string) => `You have recorded ${paid}. Changing the total changes what is still owed.`;
