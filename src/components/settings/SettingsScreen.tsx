import { changeEmail, changeUsername, saveName } from "@/app/dashboard/settings/actions";
import { Avatar, type NavUser } from "@/components/dashboard/DashNav";
import { DashPage } from "@/components/dashboard/DashPage";
import {
  DeleteAccount, FieldItem, FieldRow, GoogleField, LogOutItem, PasswordField, PhonePlan, PlanCard, SettingsNav, type FieldProps, type Usage,
} from "@/components/settings/SettingsParts";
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

export function SettingsScreen({ d, plans, demo }: { d: SettingsData; plans?: boolean; demo?: boolean }) {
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
      {/* computer */}
      <div className="hidden gap-6 md:flex">
        <SettingsNav demo={demo} />
        <div className="flex w-full max-w-[700px] min-w-0 flex-col gap-4">
          <section id="account" className="flex scroll-mt-[92px] flex-col gap-3.5 rounded-[20px] border border-line bg-surface p-5">
            <h2 className="text-base font-semibold leading-[19px]">Account</h2>
            <FieldRow {...fields.name} />
            <FieldRow {...fields.email} />
            <FieldRow {...fields.link} />
            <PasswordField lastChanged={d.lastChanged} hasPassword={d.hasPassword} demo={demo} />
            <GoogleField connected={d.hasGoogle} demo={demo} />
          </section>
          <PlanCard plan={d.plan} usage={d.usage} open={!!plans} currency={d.currency} />
          <section id="domain" className="flex scroll-mt-[92px] flex-col gap-2.5 rounded-[20px] border border-line bg-surface p-5">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold leading-[19px]">Your own domain</h2>
              <span className="rounded-full bg-accent-soft px-2 py-[3px] text-[11px] font-semibold leading-[13px] text-[#C2371A]">Pro · soon</span>
            </div>
            <p className="text-[13px] text-muted">Use {d.domainIdea} instead of {link}. We will walk you through it step by step.</p>
          </section>
          <DeleteAccount username={d.username} demo={demo} />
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
        <PhonePlan plan={d.plan} line={d.planLine} open={!!plans} currency={d.currency} />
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
