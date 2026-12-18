"use client";

import { useEffect, useState } from "react";
import { Pause, X } from "lucide-react";
import { LockTrigger, usePlanLock } from "@/components/plan/PlanLock";
import { lockButton } from "@/lib/plan-copy";
import { pausedNotice } from "@/lib/smart";
import { cx } from "@/lib/utils";

const KEY = "rink:smart-paused-dismissed";

/**
 * "Your 3 Smart rules are paused. They are safe, and come back when you move to Pro." A calm note with an Upgrade button.
 * On the Smart tab it always shows while rules are paused; on Home it can be dismissed (remembered in this browser, and
 * it comes back if the number of paused rules changes).
 */
export function SmartPausedNotice({ count, dismissable }: { count: number; dismissable?: boolean }) {
  const plan = usePlanLock();
  const [hidden, setHidden] = useState(dismissable ? true : false);
  useEffect(() => {
    if (!dismissable) return;
    try { setHidden(localStorage.getItem(KEY) === String(count)); } catch { setHidden(false); }
  }, [dismissable, count]);
  if (count <= 0 || hidden) return null;
  return (
    <div role="status" className={cx("flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-app px-4 py-3 text-[13px]", dismissable && "pr-3")}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-surface text-muted"><Pause size={16} aria-hidden /></span>
      <p className="min-w-0 flex-1 basis-56 font-medium leading-[18px]">{pausedNotice(count)}</p>
      <LockTrigger lock="smartRules" className="hit inline-flex h-9 shrink-0 items-center justify-center rounded-xl bg-accent px-3.5 text-[13px] font-semibold text-white hover:brightness-95">{lockButton("smartRules", plan?.plan ?? "free")}</LockTrigger>
      {dismissable && (
        <button type="button" aria-label="Dismiss" onClick={() => { try { localStorage.setItem(KEY, String(count)); } catch { /* private mode */ } setHidden(true); }} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-ink"><X size={15} /></button>
      )}
    </div>
  );
}
