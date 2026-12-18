import Link from "next/link";
import { ArrowLeft, Eye, Plus, Search } from "lucide-react";
import { DashPage } from "@/components/dashboard/DashPage";
import { FormsTable, type FormRowView } from "@/components/forms/FormsTable";
import { templateIcon } from "@/components/forms/icons";
import { Illustration } from "@/components/Illustration";
import { PageAlert } from "@/components/PageAlert";
import type { FormListItem } from "@/lib/form-data";
import { lastAnswerLabel, madeLabel } from "@/lib/form-labels";
import { pastCloseDay, TEMPLATES, templateByKey } from "@/lib/forms";
import { plural, cx } from "@/lib/utils";
import { LockTag } from "@/components/plan/PlanLock";
import { GateButton } from "@/components/plan/UpgradeDialog";
import { UsageBanner } from "@/components/plan/UsageBanner";
import type { Gate } from "@/lib/plan-gate";
import { INCLUDED, lockButton } from "@/lib/plan-copy";

export function NewFormButton({ demo, label = "New form", className, gate }: { demo?: boolean; label?: string; className?: string; gate?: Gate }) {
  const cls = cx("hit inline-flex items-center justify-center gap-[7px] rounded-[11px] bg-accent px-3.5 py-[9px] text-[13px] font-semibold text-white hover:brightness-95", className);
  if (gate?.blocked) {
    const header = gate.locked && label === "New form";
    return <GateButton gate={gate} className={cls} variant={header ? "header" : undefined} lockLabel={gate.former ? label : header ? "Upgrade" : lockButton("forms", gate.plan)}><Plus size={16} /> {label}</GateButton>;
  }
  return (
    <Link href={demo ? "/demo/dash/forms/new" : "/dashboard/forms/new"}
      className={cx("hit inline-flex items-center justify-center gap-[7px] rounded-[11px] bg-accent px-3.5 py-[9px] text-[13px] font-semibold text-white hover:brightness-95", className)}>
      <Plus size={16} /> {label}
    </Link>
  );
}

const Steps = [["Pick a start", "A ready-made form, or a blank one."], ["Add your questions", "Short answers, choices, ratings, files."], ["Share the link", "On WhatsApp, your page, or anywhere."]];

/** Forms (Figma G1 first time, G4 list, G3 form not found). `tz` is the owner's time zone, for the dates. */
export function FormsScreen({ forms, error, notice, demo, tz = "UTC", gate }: { forms: FormListItem[]; error?: string; notice?: string; demo?: boolean; tz?: string; gate?: Gate }) {
  const newHref = demo ? "/demo/dash/forms/new" : "/dashboard/forms/new";
  if (notice) {
    return (
      <DashPage demo={demo} title="Forms" tight actions={<NewFormButton demo={demo} />}>
        <p role="status" className="rounded-2xl bg-[#FFF4D6] p-5 text-sm font-medium text-[#7A5A00]">{notice}</p>
      </DashPage>
    );
  }

  // the first-time screen only when there is nothing to list: a Free person who still has forms sees them, with a calm banner (owner, 18 Dec)
  if (forms.length === 0) {
    return (
      <DashPage demo={demo} title="Forms" tight actions={<NewFormButton demo={demo} gate={gate} />} actionsOnPhone={false}>
        {error && <PageAlert message={error} className="mb-5" />}
        <div className="grid min-h-[calc(100dvh-56px-68px-82px)] place-items-center md:-mb-12 md:-mt-[22px] md:min-h-[calc(100dvh-64px)] md:pb-7">
          <section className="flex w-full max-w-[358px] flex-col items-center gap-3 rounded-[20px] border border-line bg-surface px-5 py-[22px] text-center md:max-w-[680px] md:gap-4 md:px-12 md:py-8">
            <Illustration name="form" className="w-[200px]" />
            {gate?.locked && !gate.former && <LockTag tag="Starter" />}
            <h2 className="font-display text-[22px] font-bold leading-7 md:text-[28px] md:leading-9">Collect answers from your people</h2>
            <p className="hidden max-w-[582px] text-sm leading-[17px] text-muted md:block">Make a form in a few minutes. Share the link or put it on your page, then read every answer in one place.</p>
            {/* three steps: side by side on a computer, one line each on a phone */}
            <ol className="flex w-full flex-col gap-2 text-left md:grid md:grid-cols-3 md:gap-3">
              {Steps.map(([t, d], i) => (
                <li key={t} className="flex items-center gap-3 rounded-[14px] bg-app px-3.5 py-2.5 md:h-[111px] md:flex-col md:items-start md:justify-start md:gap-2 md:p-4">
                  <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-ink text-[9px] font-bold text-white">{i + 1}</span>
                  <span className="flex flex-col gap-0.5 md:mt-1.5">
                    <span className="text-sm font-semibold leading-[17px]">{t}</span>
                    <span className="hidden text-xs leading-[15px] text-muted md:block">{d}</span>
                  </span>
                </li>
              ))}
            </ol>
            <div className="flex w-full flex-wrap items-center justify-center gap-2.5 md:mt-1 md:w-auto">
              {gate?.blocked
                ? <GateButton gate={gate} lockLabel={lockButton("forms", gate.plan)} className="hit inline-flex h-[42px] w-full items-center justify-center gap-[7px] rounded-[11px] bg-accent px-[18px] text-sm font-semibold text-white hover:brightness-95 md:w-auto"><Plus size={18} /> Create your first form</GateButton>
                : <Link href={newHref} className="hit inline-flex h-[42px] w-full items-center justify-center gap-[7px] rounded-[11px] bg-accent px-[18px] text-sm font-semibold text-white hover:brightness-95 md:w-auto"><Plus size={18} /> Create your first form</Link>}
              <Link href="/demo/f" target="_blank" className="hit inline-flex h-[42px] w-full items-center justify-center gap-[7px] rounded-[11px] border border-line bg-surface px-[18px] text-sm font-semibold hover:bg-app md:h-[44px] md:w-auto"><Eye size={18} /> See an example</Link>
            </div>
            <p className="text-xs leading-[15px] text-[#666C77]">Or start from a ready-made form</p>
            <div className="flex flex-wrap justify-center gap-2 md:-mx-6">
              {TEMPLATES.filter((t) => t.key !== "blank").map((t) => {
                const Icon = templateIcon(t.key);
                const chip = "hit inline-flex h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface px-3.5 text-[13px] font-semibold hover:bg-app";
                if (gate?.blocked) return <GateButton key={t.key} gate={{ ...gate, full: false }} lockLabel={t.key === "feedback" ? "Feedback" : t.name} className={chip}><Icon size={14} strokeWidth={1.8} /> {t.key === "feedback" ? "Feedback" : t.name}</GateButton>;
                return (
                  <Link key={t.key} href={`${newHref}?template=${t.key}`} className={chip}>
                    <Icon size={14} strokeWidth={1.8} /> {t.key === "feedback" ? "Feedback" : t.name}
                  </Link>
                );
              })}
            </div>
            <p className="hidden text-xs leading-[15px] text-muted md:block">{gate?.locked ? `${INCLUDED} People fill your form on their phone, no account needed.` : "People fill your form on their phone. They do not need an account."}</p>
          </section>
        </div>
      </DashPage>
    );
  }

  const rows: FormRowView[] = forms.map((f) => ({
    id: f.id, slug: f.slug, title: f.title, status: f.status, template: f.template, templateName: templateByKey(f.template).name,
    answers: f.answers, unread: f.unread, onPage: f.onPage, made: madeLabel(f.created_at, tz), last: lastAnswerLabel(f.last, tz),
    createdAt: f.created_at,
    state: f.max_answers !== null && f.answers >= f.max_answers ? "full" : pastCloseDay(f.close_on) ? "ended" : undefined,
  }));
  const unread = forms.reduce((s, f) => s + f.unread, 0);
  return (
    <DashPage demo={demo} title="Forms" tight actions={<NewFormButton demo={demo} gate={gate} />} actionsOnPhone={false}>
      {error && <PageAlert message={error} className="mb-5" />}
      {gate && <UsageBanner gate={gate} hasData className="mb-4" />}
      <div className="mb-4 hidden md:block">
        <h2 className="font-display text-xl font-bold leading-[26px]">Your forms</h2>
        <p className="mt-0.5 text-[13px] leading-4 text-muted">{plural(forms.length, "form")}{unread > 0 ? ` · ${unread} new ${unread === 1 ? "answer" : "answers"} waiting` : ""}</p>
      </div>
      <FormsTable rows={rows} demo={demo}
        fab={<NewFormButton demo={demo} gate={gate} className="h-[52px] w-full rounded-[14px] text-sm" />} />
    </DashPage>
  );
}

/** Figma G3: the form you asked for is not there. */
export function FormNotFound({ demo }: { demo?: boolean }) {
  const back = demo ? "/demo/dash/forms" : "/dashboard/forms";
  return (
    <DashPage demo={demo} title="Forms" tight actions={<NewFormButton demo={demo} />} actionsOnPhone={false}>
      <div className="grid min-h-[calc(100dvh-56px-68px-82px)] place-items-center md:-mb-12 md:-mt-[22px] md:min-h-[calc(100dvh-64px)] md:pb-7">
        <section className="flex w-full max-w-[520px] flex-col items-center gap-3 rounded-[20px] border border-line bg-surface px-6 py-10 text-center md:px-12">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-subtle text-ink"><Search size={26} strokeWidth={1.8} /></span>
          <h2 className="mt-1 font-display text-[22px] font-bold leading-7">We could not find that form</h2>
          <p className="max-w-[420px] text-sm leading-[17px] text-muted">It may have been deleted, or the link may be wrong. Your other forms are safe.</p>
          <Link href={back} className="hit mt-1 inline-flex h-[42px] items-center justify-center gap-[7px] rounded-[11px] bg-accent px-[18px] text-sm font-semibold text-white hover:brightness-95"><ArrowLeft size={18} /> Back to your forms</Link>
        </section>
      </div>
    </DashPage>
  );
}
