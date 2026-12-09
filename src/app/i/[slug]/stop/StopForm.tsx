"use client";

import { useState, useTransition } from "react";
import { stopReminders } from "./actions";

export function StopForm({ slug, token }: { slug: string; token: string }) {
  const [state, setState] = useState<"ask" | "done" | "error">("ask");
  const [pending, run] = useTransition();
  if (state === "done") return <p role="status" className="text-[15px] leading-6">Done. You won’t get any more automatic reminders for this invoice. The invoice is still open, and the person who sent it may contact you about it.</p>;
  return (
    <>
      <p className="text-[15px] leading-6 text-muted">Press the button and Rink stops sending automatic reminder emails for this invoice.</p>
      {state === "error" && <p role="alert" className="text-sm text-danger">That didn’t work. Please try again.</p>}
      <button type="button" disabled={pending} onClick={() => run(async () => { const r = await stopReminders(slug, token); setState(r.ok ? "done" : "error"); })}
        className="h-12 rounded-xl bg-accent px-5 text-[15px] font-semibold text-white hover:brightness-95 disabled:opacity-60">{pending ? "Stopping…" : "Stop reminders"}</button>
    </>
  );
}
