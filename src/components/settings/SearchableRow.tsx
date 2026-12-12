"use client";

import { useState, useTransition } from "react";
import { setSearchable } from "@/app/dashboard/settings/actions";
import { Switch } from "@/components/forms/ui";

/** Settings · Account: "Show my page in Google" (Figma D6, Phone · Settings · Account). On unless the creator turns it off. */
export function SearchableRow({ on: initial, address, demo }: { on: boolean; address: string; demo?: boolean }) {
  const [on, setOn] = useState(initial);
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const change = (next: boolean) => {
    setOn(next);
    setError("");
    if (demo) return;
    start(async () => {
      const r = await setSearchable(next);
      if (r.error) { setOn(!next); setError(r.error); }
    });
  };
  return (
    <div>
      <p className="mb-2 px-0.5 text-xs font-semibold leading-[15px] text-muted md:hidden">Search</p>
      <section className="rounded-2xl border border-line bg-surface px-4 py-3.5 md:rounded-[20px] md:p-5">
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold leading-[17px] md:text-[15px] md:leading-[18px]">Show my page in Google</h2>
            <p className="mt-0.5 text-xs leading-[15px] text-muted md:text-[13px] md:leading-4">Let search engines find {address}. Turn it off to keep your page out of Google.</p>
          </div>
          <Switch on={on} onChange={change} label="Show my page in Google" />
        </div>
        <p className="mt-2 text-xs leading-[15px] text-muted md:text-[13px] md:leading-4">Google can take a few days or weeks to show or hide your page after you change this. It is not instant.</p>
        {error && <p role="alert" className="mt-2 text-xs font-medium text-danger">{error}</p>}
      </section>
    </div>
  );
}
