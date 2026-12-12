"use client";

import { useState, useTransition } from "react";
import { saveEmailPref } from "@/app/dashboard/settings/actions";
import { Switch } from "@/components/forms/ui";
import { cx } from "@/lib/utils";
import { emailPref, INTRO, PREF_GROUPS, type PrefRow } from "@/lib/email-prefs";

/** Same look as the Settings switch, but it cannot be used (always-on rows and emails that are not sent yet). */
function LockedSwitch({ on, label }: { on: boolean; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-disabled="true" disabled aria-label={label}
      className={cx("relative h-[22px] w-[38px] shrink-0 cursor-not-allowed rounded-full opacity-50 forced-colors:border-2 forced-colors:border-[GrayText]", on ? "bg-accent" : "bg-[#D5D7DA]")}>
      <i className={cx("absolute top-[2px] block h-[18px] w-[18px] rounded-full bg-white shadow-sm", on ? "left-[18px]" : "left-[2px]")} />
    </button>
  );
}

/** Settings · Notifications: which emails Rink sends. Grouped rows; each has a title, one line and a switch. Saves per switch. */
export function NotificationsTab({ prefs, demo }: { prefs: Record<string, boolean>; demo?: boolean }) {
  const [state, setState] = useState(prefs);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [, start] = useTransition();
  const value = (r: PrefRow) => emailPref(state, r.key);
  const change = (r: PrefRow, next: boolean) => {
    setState((s) => ({ ...s, [r.key]: next }));
    setErrors((e) => ({ ...e, [r.key]: "" }));
    if (demo) return;
    start(async () => {
      const res = await saveEmailPref(r.key, next);
      if (res.error) {
        setState((s) => ({ ...s, [r.key]: !next }));
        setErrors((e) => ({ ...e, [r.key]: res.error! }));
      }
    });
  };
  return (
    <>
      <p className="text-[13px] leading-[18px] text-muted">{INTRO}</p>
      {demo && <p className="text-[13px] leading-[18px] text-muted">This is a demo. Nothing is saved.</p>}
      {PREF_GROUPS.map((g) => (
        <section key={g.id} className="rounded-[20px] border border-line bg-surface p-5">
          <h2 className="text-base font-semibold leading-[19px]">{g.title}</h2>
          <ul className="mt-2 divide-y divide-line">
            {g.rows.map((r) => (
              <li key={r.key} className="py-3 first:pt-1 last:pb-0">
                <div className="flex min-h-14 items-center gap-4 md:min-h-11">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold leading-[17px] md:text-[15px] md:leading-[18px]">{r.title}</h3>
                      {r.soon && <span className="rounded-full bg-subtle px-2 py-[3px] text-xs font-semibold leading-[13px] text-muted">Coming soon</span>}
                      {r.locked && <span className="rounded-full bg-subtle px-2 py-[3px] text-xs font-semibold leading-[13px] text-muted">Always on</span>}
                    </div>
                    <p className="mt-0.5 text-xs leading-[15px] text-muted md:text-[13px] md:leading-4">{r.hint}</p>
                  </div>
                  {r.locked || r.soon
                    ? <LockedSwitch on={value(r)} label={r.title} />
                    : <Switch on={value(r)} onChange={(v) => change(r, v)} label={r.title} />}
                </div>
                {errors[r.key] && <p role="alert" className="mt-2 text-xs font-medium text-danger">{errors[r.key]}</p>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
