import { STATUS_LABEL, type ShownStatus } from "@/lib/invoices";
import { cx } from "@/lib/utils";

const TONE: Record<ShownStatus, string> = {
  draft: "bg-subtle text-muted",
  sent: "bg-accent-soft text-accent",
  part: "bg-[#FFFAEB] text-[#B54708]",
  paid: "bg-ok-soft text-ok-ink",
  overdue: "bg-[#FEF3F2] text-danger",
  cancelled: "bg-subtle text-muted line-through",
};

/** Where an invoice stands: Draft, Sent, Part paid, Paid, Overdue or Cancelled. */
export function StatusPill({ status, className }: { status: ShownStatus; className?: string }) {
  return <span className={cx("inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-[15px]", TONE[status], className)}>{STATUS_LABEL[status]}</span>;
}
