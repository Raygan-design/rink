"use client";

import { LockTrigger } from "@/components/plan/PlanLock";
import { LOCKS, lockButton } from "@/lib/plan-copy";
import { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { downloadQr } from "@/lib/qr-download";
import { Calendar, Check, ChevronRight, Copy, Download, Link2, Lock, Mail, Plus, QrCode, Send, Smartphone, Trash2 } from "lucide-react";
import { saveForm } from "@/app/dashboard/forms/actions";
import { DeleteFormDialog } from "@/components/forms/FormRowMenu";
import { StatusPill } from "@/components/forms/FormsTable";
import { useFormDraft } from "@/components/forms/FormDraft";
import { LinkText } from "@/components/forms/LinkText";
import { Switch } from "@/components/forms/ui";
import { pastCloseDay, slugify, slugProblem } from "@/lib/forms";
import { cx } from "@/lib/utils";
import { copyOrThrow } from "@/lib/copy";

const card = "flex flex-col gap-4 rounded-[20px] border border-line bg-surface px-[22px] pb-[22px] pt-5";
const label = "text-[13px] font-semibold leading-4";
const input = "h-[42px] w-full rounded-xl border border-[#D5D7DA] bg-surface px-3.5 text-sm placeholder:text-[#666C77] focus:border-ink";

function Head({ icon: Icon, title, sub, right }: { icon: React.ComponentType<{ size?: number; strokeWidth?: number }>; title: string; sub: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-px grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-subtle"><Icon size={18} strokeWidth={1.8} /></span>
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-semibold leading-[19px]">{title}</h3>
        <p className="mt-0.5 text-[13px] leading-4 text-muted">{sub}</p>
      </div>
      {right}
    </div>
  );
}

/** The Settings tab (Figma G8, was called Share): the link and QR, taking answers, the card on your page, and delete. */
export function FormShare({ siteUrl, ownerName, onPage, canQr = true, billing = "/dashboard/settings?tab=billing" }: { siteUrl: string; ownerName: string; onPage: boolean; /** QR codes are on the Starter plan and above */ canQr?: boolean; billing?: string }) {
  const { form, draft, change, slug, setSlug, demo, saveNow } = useFormDraft();
  const [sure, setSure] = useState(false);
  const url = `${siteUrl}/f/${slug}`;
  const shown = url.replace(/^https?:\/\//, "");
  const [copied, setCopied] = useState(false);
  const [edit, setEdit] = useState(false);
  const [want, setWant] = useState(slug);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(false);
  // the QR code is only made when they ask for it (and only on Starter and above), never by default
  const [qr, setQr] = useState("");
  const [making, setMaking] = useState(false);
  const makeQr = async () => {
    setMaking(true);
    try { setQr(await QRCode.toDataURL(`${url}?s=qr`, { margin: 1, width: 400, color: { dark: "#14130F", light: "#FFFFFF" } })); } catch { /* the button stays, they can tap again */ }
    setMaking(false);
  };
  // the link changed (a new ending): an old code would point at the old link, so it goes away
  useEffect(() => { setQr(""); }, [url]);

  const copy = async () => { try { await copyOrThrow(url); setCopied(true); setTimeout(() => setCopied(false), 1400); } catch { /* blocked */ } };
  const open = draft.status === "open";
  const pill = "hit inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-app px-3 text-[13px] font-medium hover:bg-subtle";
  const text = encodeURIComponent(`${draft.title}: ${url}`);

  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-3.5 px-4 pb-10 pt-3.5 md:px-0 md:pt-6">
      <section className={card}>
        <Head icon={Link2} title="Your form link" sub="Anyone with this link can fill in your form. No account needed." />
        <div className="flex flex-col gap-2.5 md:flex-row">
          <div className={cx("flex h-11 min-w-0 items-center gap-2 rounded-xl border px-3.5 md:flex-1", edit ? "border-[1.5px] border-ink bg-surface focus-within:border-accent" : "border-line bg-app")}>
            {edit ? (
              <>
                <span className="select-none text-sm text-[#666C77]">rinkbio.com/f/</span>
                <input value={want} maxLength={40} autoFocus aria-label="Link name" onChange={(e) => { setWant(e.target.value.toLowerCase().replace(/[\s_]+/g, "-").replace(/[^a-z0-9-]/g, "").replace(/-{2,}/g, "-").slice(0, 40)); setMsg(null); }} className="min-w-0 flex-1 bg-transparent text-sm font-semibold" />
                <button type="button" onClick={() => { setEdit(false); setSure(false); setMsg(null); }} className="text-[13px] font-semibold text-muted hover:text-ink">Cancel</button>
                <button type="button" disabled={busy || !want || slugify(want) === slug || !!slugProblem(slugify(want))} className="text-[13px] font-semibold text-accent disabled:opacity-50"
                  onClick={async () => {
                    const finalSlug = slugify(want);
                    // changing the link breaks the old one (and any printed QR code), so ask once first
                    if (!sure) { setSure(true); return; }
                    setSure(false);
                    if (demo) { setSlug(finalSlug); setEdit(false); return; }
                    setBusy(true);
                    const r = await saveNow({ slug: finalSlug });
                    setBusy(false);
                    if (r.ok) { setSlug(finalSlug); setEdit(false); setMsg({ ok: true, text: "Link changed. The old link stops working." }); } else setMsg({ ok: false, text: r.error });
                  }}>{busy ? "Saving" : sure ? "Yes, change it" : "Save"}</button>
              </>
            ) : (
              <>
                <span className="truncate text-sm text-[#666C77]">rinkbio.com/f/<span className="font-semibold text-ink">{slug}</span></span>
                <span className="flex-1" />
                <button type="button" onClick={() => { setWant(slug); setEdit(true); }} className="text-[13px] font-semibold text-accent">Change</button>
              </>
            )}
          </div>
          <button type="button" onClick={copy} className="hit inline-flex h-[42px] shrink-0 items-center justify-center gap-[7px] rounded-[11px] bg-accent px-[18px] text-sm font-semibold text-white hover:brightness-95 md:w-[124px] md:px-0">
            {copied ? <Check size={18} /> : <Copy size={18} />} {copied ? "Copied" : "Copy link"}
          </button>
        </div>
        {edit && <p className={cx("-mt-2 text-xs", want && slugProblem(slugify(want)) ? "font-medium text-danger" : "text-muted")}>{want && slugProblem(slugify(want)) ? slugProblem(slugify(want)) : "Letters, numbers and dashes, 3 to 40. The old link stops working."}</p>}
        {sure && <p role="alert" className="-mt-2 rounded-[10px] bg-[#FFFAEB] px-3 py-2 text-[13px] leading-[18px] text-[#B54708]">The old link and any QR code or message that has it will stop working. Press “Yes, change it” to go on.</p>}
        {msg && <p role="status" className={cx("-mt-2 text-xs font-medium", msg.ok ? "text-ok-ink" : "text-danger")}>{msg.text}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-0.5 text-[13px] text-muted">Share on</span>
          <a className={pill} href={`https://wa.me/?text=${text}`} target="_blank" rel="noopener noreferrer"><Send size={14} className="text-ok-ink" /> WhatsApp</a>
          <a className={pill} href={`mailto:?subject=${encodeURIComponent(draft.title)}&body=${text}`}><Mail size={14} /> Email</a>
          <button type="button" className={pill} onClick={copy}><Link2 size={14} className="text-accent" /> Instagram bio</button>
        </div>
        <div className="flex flex-col items-start gap-4 rounded-[14px] bg-app p-3.5 md:flex-row md:items-center">
          <span className="grid h-[112px] w-[112px] shrink-0 place-items-center rounded-xl border border-line bg-surface p-2">
            {qr
              ? <img src={qr} alt={`QR code for ${shown}`} className="h-full w-full" />
              : canQr ? <QrCode size={34} strokeWidth={1.4} className="text-muted/50" aria-hidden /> : <Lock size={26} strokeWidth={1.6} className="text-muted/60" aria-hidden />}
          </span>
          <div className="flex min-w-0 flex-col gap-1.5">
            <p className="text-sm font-semibold leading-[17px]">QR code</p>
            <p className="text-[12.5px] leading-[15px] text-muted">{canQr ? "Print it or show it on a screen. Phones open the form right away." : `${LOCKS.formQr.reason} Included with Starter and Pro.`}</p>
            {!canQr
              ? <LockTrigger lock="formQr" className="hit mt-1.5 inline-flex h-9 w-fit items-center gap-[7px] rounded-[11px] bg-subtle px-3.5 text-[13px] font-semibold text-muted hover:text-ink"><Lock size={14} aria-hidden /> {lockButton("formQr", "free")}</LockTrigger>
              : qr
                ? <span className="mt-1.5 flex flex-wrap gap-2">
                    <button type="button" onClick={() => { void downloadQr(`${url}?s=qr`, slug, "png"); }} className="hit inline-flex h-9 w-fit items-center gap-[7px] rounded-[11px] border border-line bg-surface px-3.5 text-[13px] font-semibold hover:bg-app"><Download size={16} /> PNG</button>
                    <button type="button" onClick={() => { void downloadQr(`${url}?s=qr`, slug, "svg"); }} className="hit inline-flex h-9 w-fit items-center gap-[7px] rounded-[11px] border border-line bg-surface px-3.5 text-[13px] font-semibold hover:bg-app"><Download size={16} /> SVG</button>
                  </span>
                : <button type="button" onClick={makeQr} disabled={making} className="hit mt-1.5 inline-flex h-9 w-fit items-center gap-[7px] rounded-[11px] border border-line bg-surface px-3.5 text-[13px] font-semibold hover:bg-app disabled:opacity-60"><QrCode size={16} /> {making ? "Making it…" : "Generate QR code"}</button>}
          </div>
        </div>
      </section>

      <section className={card}>
        <Head icon={Lock} title="Accepting responses" sub="Turn this off to close the form. Turn it back on any time."
          right={<span className="flex shrink-0 items-center gap-3"><StatusPill status={draft.status} /><Switch on={open} onChange={(v) => change("status", v ? "open" : draft.status === "draft" ? "draft" : "closed")} label="Accepting responses" /></span>} />
        <div className="flex flex-col gap-2">
          <span className={label}>When it is closed, people see</span>
          <LinkText value={draft.closed_message} maxLength={300} onChange={(v) => change("closed_message", v)} aria-label="When it is closed, people see" className={cx(input, "min-h-12 h-auto py-3.5 leading-[17px]")} />
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="flex flex-col gap-2">
            <span className={label}>Stop after this many answers <span className="ml-1 text-xs font-normal text-[#666C77]">optional</span></span>
            <input type="number" min={1} max={100000} step={1} inputMode="numeric" value={draft.max_answers ?? ""} placeholder="No limit" onChange={(e) => { const n = Math.floor(Number(e.target.value)); change("max_answers", e.target.value === "" || !(n >= 1) ? null : Math.min(n, 100000)); }} className={input} aria-describedby="max-help" />
            <span id="max-help" className="text-xs text-muted">Counts answers, not people or seats. Leave empty for no limit.</span>
          </label>
          <label className="flex flex-col gap-2">
            <span className={label}>Close on this date <span className="ml-1 text-xs font-normal text-[#666C77]">optional</span></span>
            <span className="relative block">
              <Calendar size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input type="date" min="2000-01-01" max="2100-12-31" value={draft.close_on ?? ""} onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => change("close_on", e.target.value || null)} className={cx(input, "pl-[39px] [&::-webkit-calendar-picker-indicator]:hidden", !draft.close_on && "text-[#666C77]")} />
            </span>
          <span className="text-xs text-muted">The form closes at the end of that day, midnight in West Africa (Lagos, Accra).</span>
          </label>
        </div>
        {draft.close_on && pastCloseDay(draft.close_on) && (
          <p role="status" className="rounded-[10px] bg-[#FFFAEB] px-3 py-2.5 text-[13px] leading-[18px] text-[#B54708]">That date has passed, so nobody can send this form. Pick a later date, or clear it.</p>
        )}
        <div className="flex items-center gap-3">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold leading-[17px]">One answer for each person</span>
            <span className="mt-0.5 block text-[12.5px] leading-[15px] text-muted">Stops the same browser on the same phone sending again.</span>
          </span>
          <Switch on={draft.one_per_person} onChange={(v) => change("one_per_person", v)} label="One answer for each person" />
        </div>
        <div className="flex items-center gap-3">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold leading-[17px]">Email me new answers</span>
            <span className="mt-0.5 block text-[12.5px] leading-[15px] text-muted">We email you when someone sends this form. To keep your inbox calm we send at most 10 an hour, and every answer is still in your Answers.</span>
          </span>
          <Switch on={draft.notify_email} onChange={(v) => change("notify_email", v)} label="Email me new answers" />
        </div>
        {form.template === "booking" && (
          <p className="rounded-[10px] bg-subtle px-3 py-2.5 text-[13px] leading-[18px] text-muted">This form takes booking requests. It does not check your calendar, so two people can ask for the same time. Reply to each person to confirm.</p>
        )}
      </section>

      <section className={card}>
        <Head icon={Smartphone} title="On your page" sub="Add the form to your Rink page. People tap it to open the form." />
        <div className="flex items-center gap-3 rounded-[14px] border border-line px-4 py-3.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><Smartphone size={18} strokeWidth={1.5} /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-semibold leading-[18px]">{draft.title}</span>
            <span className="mt-px block truncate text-[12.5px] leading-[15px] text-muted">{draft.description || "Fill in this form"}</span>
          </span>
          <ChevronRight size={18} className="shrink-0" />
        </div>
        <div className="flex items-center gap-2.5">
          <span className="min-w-0 flex-1 text-[13px] text-muted">{onPage ? "On your page" : "Not on your page yet"}</span>
          {onPage
            ? <Link href="/dashboard/editor" className="hit inline-flex h-[34px] items-center gap-[7px] rounded-[11px] border border-line bg-surface px-3.5 text-[13px] font-semibold hover:bg-app">Edit on my page</Link>
            : <Link href={demo ? "/demo/dash/forms" : `/dashboard/editor?addform=${form.id}`} className="hit inline-flex h-[34px] items-center gap-[7px] rounded-[11px] bg-accent px-3.5 text-[13px] font-semibold text-white hover:brightness-95"><Plus size={16} /> Add to my page</Link>}
        </div>
      </section>

      <section className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-[22px] py-4">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold leading-[17px]">Delete this form</span>
          <span className="mt-0.5 block text-[12.5px] leading-[15px] text-muted">Removes the form and every answer. Cannot be undone.</span>
        </span>
        <button type="button" onClick={() => setDel(true)} className="hit inline-flex h-[34px] shrink-0 items-center gap-[7px] rounded-[11px] bg-[#FEF3F2] px-3.5 text-[13px] font-semibold text-danger hover:brightness-95"><Trash2 size={16} /> Delete</button>
      </section>
      {del && <DeleteFormDialog id={form.id} title={draft.title} demo={demo} onClose={() => setDel(false)} />}
      <span hidden>{ownerName}</span>
    </div>
  );
}
