import type { DeleteWarning } from "@/app/dashboard/invoices/delete-warning";

/** The words of the delete-account warning: "You have 2 unpaid invoices (GH₵1,200). Their links will stop working. Download your data first." Empty when nothing is unpaid. */
export function deleteWarningText(w: Pick<DeleteWarning, "count" | "owedText">): string {
  if (w.count <= 0) return "";
  const one = w.count === 1;
  return `You have ${one ? "1 unpaid invoice" : `${w.count.toLocaleString("en-GB")} unpaid invoices`}${w.owedText ? ` (${w.owedText})` : ""}. ${one ? "Its link" : "Their links"} will stop working. Download your data first.`;
}
