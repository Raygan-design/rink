import { changeEmail, changeUsername, saveName } from "@/app/dashboard/settings/actions";
import { Avatar, type NavUser } from "@/components/dashboard/DashNav";
import { DashPage } from "@/components/dashboard/DashPage";
import {
  DeleteAccount, FieldItem, FieldRow, GoogleField, LogOutItem, PasswordField, PhonePlan, PlanCard, PlansGrid, SettingsNav,
  type FieldProps, type SettingsTab, type Usage,
} from "@/components/settings/SettingsParts";
import { CURRENCIES } from "@/lib/currency";
import type { Currency } from "@/lib/currency";

/** Settings (Figma D6 on a computer, Phone · Settings on a phone). */

export interface SettingsData {
  user: NavUser;
  name: string;
  email: string;
  username: string;
  /** "rinkbio.com/" */
  host: string;
  lastChanged: string | null;
  hasPassword: boolean;
  hasGoogle: boolean;
  plan: string;
  /** one line for the phone's plan card */
  planLine: string;
  usage: Usage[];
  /** "ayorivers.com", made from the name, for the domain card */
  domainIdea: string;
  currency: Currency;
}

export function SettingsScreen({ d, tab = "account", base = "/dashboard", demo }: { d: SettingsData; tab?: SettingsTab; base?: string; demo?: boolean }) {
  const link = `${d.host}${d.username}`;
  const fields: Record<"name" | "email" | "link", FieldProps> = {
    name: { label: "Name", phoneLabel: "Display name", value: d.name, name: "name", action: saveName, maxLength: 60, demo },
    email: { label: "Email", value: d.email, name: "email", type: "email", action: changeEmail, demo },
    link: { label: "Your link", value: link, name: "username", prefix: d.host, maxLength: 30, action: changeUsername, demo,
      warn: `Your old link, ${link}, stops working once you change it.` },
  };
  const group = "overflow-hidden rounded-[18px] border border-line bg-surface [&>*+*]:border-t [&>*+*]:border-line";
  const label = "mb-2 text-[11px] font-bold text-muted";
  return (
    <DashPage demo={demo} title="Settings" max="max-w-none">
      {/* computer: the list on the left opens one page at a time (Figma D6, D6b, D6c) */}
      <div className="hidden gap-6 md:flex">
        <SettingsNav tab={tab} base={base} demo={demo} />
        <div className="flex w-full max-w-[700px] min-w-0 flex-col gap-4">
          {tab === "account" && (
            <>
              <section className="flex flex-col gap-3.5 rounded-[20px] border border-line bg-surface p-5">
                <h2 className="text-base font-semibold leading-[19px]">Account</h2>
                <FieldRow {...fields.name} />
                <FieldRow {...fields.email} />
                <FieldRow {...fields.link} />
                <PasswordField lastChanged={d.lastChanged} hasPassword={d.hasPassword} demo={demo} />
                <GoogleField connected={d.hasGoogle} demo={demo} />
              </section>
              <DeleteAccount username={d.username} demo={demo} />
            </>
          )}
          {tab === "billing" && (
            <>
              <PlanCard plan={d.plan} usage={d.usage} />
              <PlansGrid currency={d.currency} current={d.plan} />
              <section className="flex flex-col gap-3.5 rounded-[20px] border border-line bg-surface p-5">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold leading-[19px]">How you pay</h2>
                  <span className="rounded-full bg-accent-soft px-2 py-[3px] text-[11px] font-semibold leading-[13px] text-[#C2371A]">With paid plans</span>
                </div>
                {([["Mobile money", "MTN MoMo, Telecel Cash, AirtelTigo Money"], ["Card", "Visa and Mastercard"], ["Money", `${CURRENCIES[d.currency].symbol} ${CURRENCIES[d.currency].label.split(" ").pop()} · changes with your country`]] as const).map(([k, v]) => (
                  <p key={k} className="flex items-center gap-3 py-1 text-[13px]"><span className="font-semibold">{k}</span><span className="ml-auto text-right text-muted">{v}</span></p>
                ))}
              </section>
              <section className="flex flex-col gap-3.5 rounded-[20px] border border-line bg-surface p-5">
                <h2 className="text-base font-semibold leading-[19px]">Receipts</h2>
                <div className="flex flex-col items-center gap-1 rounded-[14px] bg-app px-4 py-[18px] text-center">
                  <p className="text-[13px] font-semibold">No payments yet</p>
                  <p className="text-xs text-muted">When you pay for a plan, each receipt shows here to download.</p>
                </div>
              </section>
            </>
          )}
          {tab === "domain" && (
            <section className="flex flex-col gap-3.5 rounded-[20px] border border-line bg-surface p-5">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold leading-[19px]">Your own domain</h2>
                <span className="rounded-full bg-accent-soft px-2 py-[3px] text-[11px] font-semibold leading-[13px] text-[#C2371A]">Pro · soon</span>
              </div>
              <p className="text-[13px] text-muted">Use {d.domainIdea} instead of {link}. We will walk you through it step by step.</p>
              <div className="flex items-center gap-2.5">
                <input disabled placeholder={d.domainIdea} aria-label="Your domain" className="min-w-0 flex-1 rounded-xl border border-line bg-app px-3 py-2.5 text-sm placeholder:text-[#A3A198]" />
                <button type="button" disabled className="rounded-[10px] bg-ink px-3.5 py-2.5 text-[13px] font-semibold text-white opacity-40">Connect</button>
              </div>
              <div className="flex flex-col gap-3 rounded-[14px] bg-app p-4">
                <p className="text-[13px] font-semibold">How it works</p>
                {[["Type the domain you own", `Like ${d.domainIdea} or links.${d.domainIdea}.`], ["Add two records where you bought it", "We show you exactly what to copy. It takes five minutes."], ["We connect it and keep it secure", `Your page opens on your domain. ${link} keeps working too.`]].map(([t, x], i) => (
                  <div key={t} className="flex gap-3">
                    <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-ink font-display text-[11px] font-bold text-white">{i + 1}</span>
                    <span><span className="block text-[13px] font-semibold">{t}</span><span className="block text-xs text-muted">{x}</span></span>
                  </div>
                ))}
              </div>
              <p className="rounded-[14px] bg-accent-soft px-4 py-3.5 text-[13px] font-medium text-[#5A4A45]">Your own domain comes with the Pro plan.</p>
            </section>
          )}
        </div>
      </div>

      {/* phone */}
      <div className="-mx-1 flex flex-col gap-3.5 md:hidden">
        <section className="flex items-center gap-[13px] rounded-[18px] border border-line bg-surface p-4">
          <Avatar user={d.user} size={52} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-base font-bold">{d.name}</p>
            <p className="mt-[3px] truncate text-xs text-muted">{d.email}</p>
          </div>
        </section>
        <PhonePlan plan={d.plan} line={d.planLine} open={tab === "billing"} currency={d.currency} />
        <div>
          <p className={label}>YOUR PAGE</p>
          <div className={group}>
            <FieldItem {...fields.link} />
            <FieldItem {...fields.name} />
            <div className="flex items-center gap-2.5 px-4 py-3.5">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">Custom domain</span>
                <span className="mt-0.5 block text-xs text-muted">Coming to Pro</span>
              </span>
              <span className="text-[11px] font-bold text-muted">SOON</span>
            </div>
          </div>
        </div>
        <div>
          <p className={label}>ACCOUNT</p>
          <div className={group}>
            <FieldItem {...fields.email} />
            <PasswordField phone lastChanged={d.lastChanged} hasPassword={d.hasPassword} demo={demo} />
            <GoogleField phone connected={d.hasGoogle} demo={demo} />
          </div>
        </div>
        <div className={group}>
          <LogOutItem demo={demo} />
          <DeleteAccount phone username={d.username} demo={demo} />
        </div>
      </div>
    </DashPage>
  );
}
