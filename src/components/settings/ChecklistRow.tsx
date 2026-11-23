"use client";

import { useEffect, useState } from "react";
import { HIDE_SETUP_KEY } from "@/components/dashboard/SetupChecklist";

/** Settings · Account: bring back the "Get set up" checklist on Home after hiding it. */
export function ChecklistRow() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => { try { setHidden(localStorage.getItem(HIDE_SETUP_KEY) === "1"); } catch { /* storage blocked */ } }, []);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-1 sm:flex-nowrap">
      <span className="w-full shrink-0 text-[13px] font-semibold sm:w-[120px]">Setup checklist</span>
      <span className="min-w-0 flex-1 truncate rounded-xl border border-line bg-app px-3 py-2.5 text-sm text-muted">{hidden ? "Hidden on Home" : "Shown on Home"}</span>
      <button type="button" disabled={!hidden}
        onClick={() => { try { localStorage.removeItem(HIDE_SETUP_KEY); } catch { /* storage blocked */ } setHidden(false); }}
        className="-my-2 min-h-11 w-[52px] shrink-0 text-left text-[13px] font-semibold text-accent hover:underline disabled:text-muted disabled:no-underline sm:min-h-0">{hidden ? "Show" : ""}</button>
    </div>
  );
}
