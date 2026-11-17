"use client";

import { useActionState, useState, useTransition } from "react";
import { deleteAccount, saveName, sendPasswordLink, type SettingsState } from "@/app/dashboard/settings/actions";
import { Button } from "@/components/ui";

const input = "w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-sm focus:border-ink";
const none: SettingsState = {};

export function NameForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState(saveName, none);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <label className="min-w-[220px] flex-1">
        <span className="mb-1.5 block text-[13px] font-semibold">Display name</span>
        <input name="name" defaultValue={name} maxLength={60} className={input} />
      </label>
      <Button disabled={pending}>{pending ? "Saving…" : "Save"}</Button>
      {state.message && <p className="w-full text-xs font-medium text-ok">{state.message}</p>}
      {state.error && <p role="alert" className="w-full text-xs font-medium text-danger">{state.error}</p>}
    </form>
  );
}

export function PasswordRow() {
  const [pending, start] = useTransition();
  const [state, setState] = useState<SettingsState>(none);
  return (
    <div>
      <div className="flex items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-3">
        <span className="text-sm font-medium">••••••••••</span>
        <button type="button" disabled={pending} onClick={() => start(async () => setState(await sendPasswordLink()))} className="text-[13px] font-semibold text-accent">
          {pending ? "Sending…" : "Change"}
        </button>
      </div>
      {state.message && <p className="mt-2 text-xs font-medium text-ok">{state.message}</p>}
      {state.error && <p role="alert" className="mt-2 text-xs font-medium text-danger">{state.error}</p>}
    </div>
  );
}

export function DeleteAccount({ username }: { username: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(deleteAccount, none);
  return (
    <div className="rounded-[20px] border border-[#F5C6C0] bg-[#FEF3F2] p-5">
      <h2 className="font-display text-[15px] font-bold text-danger">Danger zone</h2>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <p className="min-w-[240px] flex-1 text-[13px]">Delete your account and all your links, short links and analytics. This can't be undone.</p>
        {!open && <button type="button" onClick={() => setOpen(true)} className="rounded-xl bg-danger px-4 py-2.5 text-sm font-semibold text-white">Delete account</button>}
      </div>
      {open && (
        <form action={action} className="mt-3 flex flex-wrap items-end gap-3">
          <label className="min-w-[220px] flex-1">
            <span className="mb-1.5 block text-xs font-semibold">Type <b>{username}</b> to confirm</span>
            <input name="confirm" autoComplete="off" className={input} />
          </label>
          <button disabled={pending} className="rounded-xl bg-danger px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">{pending ? "Deleting…" : "Delete for good"}</button>
          <button type="button" onClick={() => setOpen(false)} className="px-2 py-3 text-sm font-semibold">Cancel</button>
          {state.error && <p role="alert" className="w-full text-xs font-medium text-danger">{state.error}</p>}
        </form>
      )}
    </div>
  );
}
