"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { ArrowLeft, ChevronLeft, Eye, Pencil, Send, Share } from "lucide-react";
import { Switch } from "@/components/forms/ui";
import { useFormDraft } from "@/components/forms/FormDraft";
import type { FormTab } from "@/components/forms/FormTabs";
import { ShareModal } from "@/components/editor/extras";
import { StatusPill } from "@/components/forms/FormsTable";
import { cx } from "@/lib/utils";

/** The bar over every screen of one form (Figma G6): back, name with a pencil, open or closed, the four tabs, Preview, Share, the bell. */
export function FormTopBar({ on, unread, demo, bell }: { on: FormTab; unread: number; demo?: boolean; bell: ReactNode }) {
  const { form, draft, change, saving, error, slug, retry } = useFormDraft();
  const before = useRef("");
  const base = demo ? "/demo/dash/forms" : "/dashboard/forms";
  const [edit, setEdit] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [justPublished, setJustPublished] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (edit) input.current?.select(); }, [edit]);

  const tabs: { href: string; label: ReactNode; on: boolean }[] = [
    { href: `${base}/${form.id}`, label: "Questions", on: on === "questions" },
    { href: `${base}/${form.id}/responses`, label: <>Answers{unread > 0 && <span className="grid h-[15px] min-w-[15px] place-items-center rounded-full bg-accent px-[7px] text-[11px] font-semibold leading-[13px] text-white md:px-[7px]">{unread}</span>}</>, on: on === "responses" },
    { href: `${base}/${form.id}?tab=look`, label: "Look", on: on === "look" },
    { href: `${base}/${form.id}?tab=share`, label: "Settings", on: on === "share" },
  ];
  const tabBar = (
    <nav aria-label="This form" className="flex gap-0.5 rounded-xl bg-subtle p-1">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} aria-current={t.on ? "page" : undefined}
          className={cx("flex h-8 flex-auto items-center pointer-coarse:h-11 justify-center gap-1.5 whitespace-nowrap rounded-[9px] px-2 text-[13px] max-[339px]:gap-1 max-[339px]:px-0.5 max-[339px]:text-xs max-[299px]:text-[11px] xl:flex-none xl:px-4", t.on ? "bg-surface font-semibold text-ink" : "font-medium text-muted hover:text-ink")}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
  const name = edit ? (
    <input ref={input} value={draft.title} maxLength={80} aria-label="Form name" onChange={(e) => change("title", e.target.value)}
      onBlur={() => { if (!draft.title.trim()) change("title", "Untitled form"); setEdit(false); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { change("title", before.current); e.currentTarget.blur(); } }}
      className="h-8 min-w-0 max-w-[260px] rounded-lg border border-ink bg-surface px-2 font-display text-lg font-bold md:text-xl" />
  ) : (
    <button type="button" onClick={() => { before.current = draft.title; setEdit(true); }} aria-label="Rename this form" className="flex min-w-0 items-center gap-2.5 text-left">
      <span className="truncate font-display text-lg font-bold leading-[23px] md:text-xl md:leading-[26px]">{draft.title}</span>
      <Pencil size={15} className="hidden shrink-0 text-muted md:block" />
    </button>
  );
  const preview = demo ? "/demo/f" : `/f/${slug}?preview=1`;
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <h1 className="sr-only">{draft.title}</h1>
      <div className="flex h-14 items-center gap-2 pl-4 pr-4 md:h-16 md:gap-3 md:pl-5 md:pr-7">
        <Link href={base} aria-label="Back to Forms" className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] pointer-coarse:h-11 pointer-coarse:w-11 md:border md:border-line md:hover:bg-app">
          <ChevronLeft size={22} className="md:hidden" /><ArrowLeft size={18} className="hidden md:block" />
        </Link>
        {name}
        <span className="max-[339px]:hidden"><StatusPill status={draft.status} /></span>
        <span className="hidden xl:block">{tabBar}</span>
        <span className="min-w-0 flex-1 break-words text-xs font-medium leading-[14px] text-muted" aria-live="polite">
          {saving === "saving" ? "Saving…"
            : saving === "saved" ? "Saved"
            : saving === "conflict" ? <span className="text-danger">{error || "Changed in another window."} <button type="button" onClick={() => window.location.reload()} className="font-semibold underline">Reload</button></span>
            : saving === "error" ? <span className="text-danger">{error || "Not saved."} <button type="button" onClick={retry} className="font-semibold underline">Try again</button></span> : null}
        </span>
        <a href={preview} target="_blank" rel="noopener noreferrer" aria-label="Preview"
          className="hit grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-line bg-surface hover:bg-app md:inline-flex md:w-auto md:gap-[7px] md:rounded-[11px] md:px-3.5 md:text-[13px] md:font-semibold">
          <Eye size={16} /><span className="hidden md:inline">Preview</span>
        </a>
        {/* Share opens the share window (copy the link, WhatsApp, QR code...); the Settings tab holds the form's options */}
        {/* Like Google Forms: a draft shows Publish. Once it is out, a switch turns answers on or off, and Share is there to send the link. */}
        {draft.status === "draft" ? (
          <button type="button" disabled={draft.questions.length === 0} title={draft.questions.length === 0 ? "Add a question first" : undefined}
            onClick={() => { change("status", "open"); setSharing(true); setJustPublished(true); }}
            className="hit inline-flex h-[34px] shrink-0 items-center justify-center gap-[7px] rounded-[11px] pointer-coarse:h-11 bg-accent px-3.5 text-[13px] font-semibold text-white hover:brightness-95 disabled:opacity-50">
            <Send size={16} /> <span>Publish</span>
          </button>
        ) : (
          <>
            <label className="hit inline-flex shrink-0 items-center gap-2 text-[13px] font-medium">
              <span className="hidden md:inline">{draft.status === "open" ? "Taking answers" : "Closed"}</span>
              <Switch on={draft.status === "open"} onChange={(v) => change("status", v ? "open" : "closed")} label="Taking answers" />
            </label>
            <button type="button" onClick={() => setSharing(true)} className="hit inline-flex h-[34px] shrink-0 items-center justify-center gap-[7px] rounded-[11px] pointer-coarse:h-11 bg-accent px-3.5 max-[339px]:px-2.5 text-[13px] font-semibold text-white hover:brightness-95">
              <Share size={16} /> <span className="max-[339px]:sr-only">Share</span>
            </button>
          </>
        )}
        <span className="hidden md:block">{bell}</span>
      </div>
      <div className="px-4 pb-3 md:px-5 xl:hidden">{tabBar}</div>
      {/* drawn at the top of the page, so it sits over the phone's bottom bar too */}
      {sharing && createPortal(<ShareModal url={`${window.location.origin}${demo ? "/demo/f" : `/f/${slug}`}`} name={draft.title} title={justPublished ? "Your form is live" : "Share your form"} qr={false} onClose={() => { setSharing(false); setJustPublished(false); }} />, document.body)}
    </header>
  );
}
