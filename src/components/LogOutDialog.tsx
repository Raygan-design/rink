"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LogOut } from "lucide-react";
import { useModal } from "@/components/useModal";
import { useInertBehind } from "@/components/Dialog";

/**
 * "Log out of Rink?" with a red Log out button. Asked before every log out, from the
 * sidebar, the Settings list and the phone. It posts a plain form to /auth/signout.
 */
export function LogOutDialog({ open, onClose, demo }: { open: boolean; onClose: () => void; demo?: boolean }) {
  const [mounted, setMounted] = useState(false);
  const [going, setGoing] = useState(false);
  useEffect(() => setMounted(true), []);
  const box = useRef<HTMLDivElement>(null);
  // focus moves in, Tab and Escape stay in the window, and the page behind can't be reached until it closes
  useModal(open && mounted, box, onClose);
  useInertBehind(open && mounted, box);
  if (!open || !mounted) return null;
  return createPortal(
    <div ref={box} className="fixed inset-0 z-50 flex items-end justify-center font-sans text-ink sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Log out of Rink?">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/40" />
      <div className="rise relative flex w-full flex-col gap-4 rounded-t-[26px] bg-surface p-5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-[0_24px_60px_rgba(24,29,39,0.25)] sm:max-w-[440px] sm:rounded-3xl sm:p-7">
        <span className="mx-auto block h-1.5 w-10 rounded-full bg-line sm:hidden" />
        <span className="grid h-12 w-12 place-items-center rounded-full bg-[#FEF3F2] text-danger"><LogOut size={22} /></span>
        <div>
          <h2 className="font-display text-[24px] font-bold leading-tight">Log out of Rink?</h2>
          <p className="mt-2 text-sm text-muted">This logs you out on every phone and computer where you are logged in. You will need your email and password (or Google) to get back in. Your page stays live for everyone.</p>
        </div>
        <form action="/auth/signout" method="post" onSubmit={(e) => { if (demo) { e.preventDefault(); onClose(); } else setGoing(true); }} className="flex flex-col gap-2 sm:flex-row-reverse">
          <button disabled={going} className="min-h-12 w-full rounded-xl bg-danger px-5 text-sm font-semibold text-white hover:brightness-95 disabled:opacity-60 sm:flex-1">{going ? "Logging out…" : "Log out everywhere"}</button>
          <button type="button" onClick={onClose} className="min-h-12 rounded-xl border border-line bg-surface px-5 text-sm font-semibold hover:bg-subtle sm:flex-1">Stay logged in</button>
        </form>
        <form action="/auth/signout" method="post" onSubmit={(e) => { if (demo) { e.preventDefault(); onClose(); } else setGoing(true); }} className="-mt-2 text-center">
          <input type="hidden" name="scope" value="local" />
          <button disabled={going} className="min-h-11 px-3 text-sm font-semibold text-muted hover:text-ink disabled:opacity-60">Only log out on this device</button>
        </form>
      </div>
    </div>,
    document.body,
  );
}
