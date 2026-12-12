"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { getDeleteWarning, type DeleteWarning } from "@/app/dashboard/invoices/delete-warning";
import { deleteWarningText } from "@/lib/delete-warning-text";

/**
 * Put this inside the "Delete account" window. It asks the server what is still owed to this person and shows nothing at all
 * when there is nothing unpaid (or while it is loading). The link goes to the data download.
 */
export function DeleteAccountWarning({ demo, className }: { demo?: boolean; className?: string }) {
  const [w, setW] = useState<DeleteWarning | null>(null);
  useEffect(() => {
    if (demo) return;
    let live = true;
    getDeleteWarning().then((r) => { if (live) setW(r); }).catch(() => { /* no warning is better than a wrong one */ });
    return () => { live = false; };
  }, [demo]);
  if (!w || w.count <= 0) return null;
  return (
    <div role="alert" className={`flex items-start gap-2.5 rounded-xl bg-[#FFF4D6] px-3.5 py-3 text-[13px] font-medium leading-relaxed text-[#7A5A00] ${className ?? ""}`}>
      <AlertTriangle size={16} aria-hidden className="mt-0.5 shrink-0" />
      <span className="min-w-0 flex-1">
        {deleteWarningText(w)}{" "}
        <a href={w.exportHref} download className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2 md:min-h-0">Download my data</a>
      </span>
    </div>
  );
}
