import Link from "next/link";
import { PageAlert } from "@/components/PageAlert";
import { ChecklistRow } from "@/components/settings/ChecklistRow";
import { SearchableRow } from "@/components/settings/SearchableRow";
import { changeUsername, saveName } from "@/app/dashboard/settings/actions";
import type { NavUser } from "@/components/dashboard/DashNav";
import { DashPage } from "@/components/dashboard/DashPage";
import {
  DeleteAccount, EmailField, FieldRow, GoogleField, LogOutItem, PasswordField, PlanCard, PlansGrid, SettingsList, SettingsNav, TwoStepField,
  type FieldProps, type SettingsTab, type Usage,
} from "@/components/settings/SettingsParts";
import { cx } from "@/lib/utils";
import { CURRENCIES } from "@/lib/currency";
import type { Currency } from "@/lib/currency";

/** Settings (Figma D6 on a computer, Phone · Settings on a phone). */

export interface SettingsData {
  user: NavUser;
  name: string;
  email: string;
  /** the verified phone number, "" when none: a second way to get a code if the password is forgotten */
  phone?: string;
  /** a new email waiting to be confirmed */
  newEmail: string | null;
  username: string;
  /** "You can change it again on 12 Dec.", while the 21 days aren't up */
  linkLocked: string | null;
  /** "rinkbio.com/" */
  host: string;
  /** "Show my page in Google"; true unless the creator turned it off */
  searchable?: boolean;
  lastChanged: string | null;
  hasPassword: boolean;
  hasGoogle: boolean;
  /** an authenticator app is set up (two-step login) */
  twoStep: boolean;
  plan: string;
  /** one line for the phone's plan card */
  usage: Usage[];
  /** "ayorivers.com", made from the name, for the domain card */
  domainIdea: string;
  currency: Currency;
  /** where "Help and feedback" writes to (env SUPPORT_EMAIL); no row without one */
  support?: string | null;
}

export function SettingsScreen({ d, tab = "account", phoneList, base = "/dashboard", demo, notice }: {
  d: SettingsData; tab?: SettingsTab; base?: string; demo?: boolean;
  /** phone: no screen was picked, so show the list. A computer always shows the tab. */
  phoneList?: boolean;
  /** after an email-change link: "done" or "half" (secure change wants the other link opened too) */
  notice?: "done" | "half";
}) {
  const link = `${d.host}${d.username}`;
  const fields: Record<"name" | "link", FieldProps> = {
    name: { label: "Name", phoneLabel: "Display name", value: d.name, name: "name", action: saveName, maxLength: 60, demo },
    link: { label: "Your link", value: link, name: "username", prefix: d.host, maxLength: 30, action: changeUsername, demo,
      warn: `Your old link, ${link}, stops working. You can change your link once every 21 days.`, locked: d.linkLocked ?? undefined },
  };
  const TITLES: Record<SettingsTab, string> = { account: "Account", security: "Security", billing: "Plan and billing", domain: "Your domain" };
  const title = (
    <>
      {phoneList
        ? <span className="md:hidden">Settings</span>
        : (
          <span className="flex min-w-0 items-center md:hidden">
            <Link href={`${base}/settings`} aria-label="Back to Settings" className="-ml-3 mr-0.5 grid h-11 w-11 shrink-0 place-items-center text-[28px] leading-none text-ink">‹</Link>
            <span className="truncate">{TITLES[tab]}</span>
          </span>
        )}
      <span className="hidden md:inline">Settings</span>
    </>
  );
  return (
    <DashPage demo={demo} title={title} max="max-w-none" lead={notice && (
      <PageAlert tone={notice === "done" ? "ok" : "notice"} param="notice" className="mb-4"
        message={notice === "done" ? "Your email is changed. Use the new one to log in from now on." : "Half done: open the link we sent to your other email too, and the change is finished."} />
    )}>
      {/* one layout on every screen (Figma D6, D6b, D6c and Phone · Settings): the pages (Account,
          Security, Plan and billing, Your domain) are a list on the left on a computer and a row of tabs on a phone */}
      {phoneList && (
        <SettingsList name={d.user.name} address={link} avatar={d.user.avatar} accent={d.user.accent} plan={d.plan} email={d.email}
          twoStep={d.twoStep} support={d.support} base={base} demo={demo} />
      )}
      <div className={cx("flex-col gap-4 md:flex md:flex-col lg:flex-row lg:gap-6", phoneList ? "hidden" : "flex")}>
        <SettingsNav tab={tab} base={base} demo={demo} />
        <div className="flex w-full max-w-[700px] min-w-0 flex-col gap-4">
          {tab === "account" && (
            <>
              <section className="flex flex-col gap-3.5 rounded-[20px] border border-line bg-surface p-5">
                <h2 className="text-base font-semibold leading-[19px]">Account</h2>
                <FieldRow {...fields.name} />
                <FieldRow {...fields.link} />
                <ChecklistRow />
              </section>
              <SearchableRow on={d.searchable !== false} address={link} demo={demo} />
              <DeleteAccount username={d.username} hasPassword={d.hasPassword} demo={demo} />
              {/* phones: Log out lives here, the computer has it in the list on the left */}
              <div className="overflow-hidden rounded-[20px] border border-line bg-surface text-danger md:hidden"><LogOutItem demo={demo} /></div>
            </>
          )}
          {tab === "security" && (
            <>
              <section className="flex flex-col gap-3.5 rounded-[20px] border border-line bg-surface p-5">
                <div>
                  <h2 className="text-base font-semibold leading-[19px]">How you log in</h2>
                  <p className="mt-1 text-[13px] text-muted">Keep your password to yourself. You can also log in with Google.</p>
                </div>
                <EmailField email={d.email} hasPassword={d.hasPassword} demo={demo} />
                <PasswordField lastChanged={d.lastChanged} hasPassword={d.hasPassword} demo={demo} />
                <GoogleField connected={d.hasGoogle} demo={demo} />
              </section>
              <section className="flex flex-col gap-3.5 rounded-[20px] border border-line bg-surface p-5">
                <div>
                  <h2 className="text-base font-semibold leading-[19px]">Extra protection</h2>
                  <p className="mt-1 text-[13px] text-muted">Even if someone learns your password, they can&apos;t get in without the code from your phone.</p>
                </div>
                <TwoStepField on={d.twoStep} hasPassword={d.hasPassword} demo={demo} />
              </section>
            </>
          )}
          {tab === "billing" && (
            <>
              <PlanCard plan={d.plan} usage={d.usage} />
              <PlansGrid currency={d.currency} current={d.plan} />
              <section className="flex flex-col gap-3.5 rounded-[20px] border border-line bg-surface p-5">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold leading-[19px]">How you pay</h2>
                  <span className="rounded-full bg-accent-soft px-2 py-[3px] text-xs font-semibold leading-[13px] text-[#FF5A36]">With paid plans</span>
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
                <span className="rounded-full bg-accent-soft px-2 py-[3px] text-xs font-semibold leading-[13px] text-[#FF5A36]">Pro · soon</span>
              </div>
              <p className="text-[13px] text-muted">Use {d.domainIdea} instead of {link}. We will walk you through it step by step.</p>
              <div className="flex items-center gap-2.5">
                <input disabled placeholder={d.domainIdea} aria-label="Your domain" className="min-w-0 flex-1 rounded-xl border border-line bg-app px-3 py-2.5 text-sm placeholder:text-[#717680]" />
                <button type="button" disabled className="rounded-[10px] bg-ink px-3.5 py-2.5 text-[13px] font-semibold text-white opacity-40">Connect</button>
              </div>
              <div className="flex flex-col gap-3 rounded-[14px] bg-app p-4">
                <p className="text-[13px] font-semibold">How it works</p>
                {[["Type the domain you own", `Like ${d.domainIdea} or links.${d.domainIdea}.`], ["Add two records where you bought it", "We show you exactly what to copy. It takes five minutes."], ["We connect it and keep it secure", `Your page opens on your domain. ${link} keeps working too.`]].map(([t, x], i) => (
                  <div key={t} className="flex gap-3">
                    <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-ink font-display text-xs font-bold text-white">{i + 1}</span>
                    <span><span className="block text-[13px] font-semibold">{t}</span><span className="block text-xs text-muted">{x}</span></span>
                  </div>
                ))}
              </div>
              <p className="rounded-[14px] bg-accent-soft px-4 py-3.5 text-[13px] font-medium text-[#5A4A45]">Your own domain comes with the Pro plan.</p>
            </section>
          )}
        </div>
      </div>

    </DashPage>
  );
}
