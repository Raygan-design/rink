"use client";

import { LockTrigger, usePlanLock } from "@/components/plan/PlanLock";
import { PlanNotice, noticeBtn } from "@/components/plan/PlanBits";
import { AMOUNTS_CANCELLED, amountsLocked, EDIT_PAID_NOTE, EDIT_SENT_NOTE, SEND_NEEDS_PLAN, SENT_STAYS } from "@/lib/invoice-copy";
import { slotUsedLine } from "@/lib/plan-copy";
import { UpgradeDialog } from "@/components/plan/UpgradeDialog";
import type { Gate } from "@/lib/plan-gate";
import { whyFailed } from "@/lib/failed";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowDown, ArrowRight, ArrowUp, Banknote, Bookmark, Check, Copy, Eye, ImageIcon, Landmark, Link2, Loader2, Lock, MoreHorizontal, Pencil, Plus, Redo2, Search, Send, Smartphone, Trash2, Undo2, Wallet, X,
} from "lucide-react";
import { addClient, invoiceStartOptions, saveBilling, saveBrand, saveInvoice, saveTemplate, suggestInvoiceNumber, uploadInvoiceLogo, type InvoicePatch } from "@/app/dashboard/invoices/actions";
import { InvoicePaper, type PaperOwner, type PaperPart } from "@/components/invoices/InvoicePaper";
import { useCrop } from "@/components/PhotoCrop";
import { InvoiceSwitcher, type SwitchItem } from "@/components/invoices/InvoiceSwitcher";
import { SendSheet, Toggle } from "@/components/invoices/SendSheet";
import { ProviderPicker } from "@/components/invoices/ProviderPicker";
import { countryFor, branchWanted } from "@/lib/pay-providers";
import { BottomSheet, type Snap } from "@/components/BottomSheet";
import { StatusPill } from "@/components/invoices/StatusPill";
import { NewCurrencyNotice } from "@/components/invoices/NewCurrencyNotice";
import { GrowBox, NumField } from "@/components/invoices/fields";
import { CURRENCIES, type Currency } from "@/lib/currency";
import { CurrencyPicker } from "@/components/invoices/CurrencyPicker";
import { FONTS } from "@/lib/font-stacks";
import {
  addDays, daysBetween, lookOf, lookTwin, DUE_CHOICES, dueText, LOOK_COLOURS, LOOK_FONTS, money, newId, niceDate, COLUMN_LIMITS, INVOICE_LIMITS, LABEL_MAX, LABELS, LAYOUTS, overTotalLimit, showsColumn, PAY_KINDS, payFor, round2, shownStatus, TEMPLATES, totals,
  type Billing, type InvoiceItem, type InvoiceLook, type InvoiceRow, type InvoiceStatus, type PayKind, type PayMethod,
  word,
} from "@/lib/invoices";
import { cx, revealOnOpen } from "@/lib/utils";
import { ClientDot } from "@/components/invoices/ClientDot";
import { DeleteInvoice } from "@/components/invoices/DeleteInvoice";
import { useHistory, useUndoKeys } from "@/components/editor/useHistory";
import { Dialog } from "@/components/Dialog";
import { FloatingMenu } from "@/components/FloatingMenu";

export interface ClientLite { id: string; name: string; email: string; phone: string; invoices: number }

type Step = 1 | 2 | 3 | 4;
type Status = "idle" | "saving" | "saved" | "error";
type Edit = Pick<InvoiceRow, "client_id" | "number" | "currency" | "issue_date" | "due_date" | "items" | "discount" | "discount_percent" | "tax_percent" | "deposit_percent" | "note" | "pay_ids">;

const STEPS: { n: Step; label: string; hint: string }[] = [
  { n: 1, label: "Who", hint: "Click any part of the invoice to change it" },
  { n: 2, label: "What", hint: "Each line is its own box. Press Enter to start a second line" },
  { n: 3, label: "Pay", hint: "Your client sees every way to pay that is switched on" },
  { n: 4, label: "Look", hint: "This is what your client will see" },
];
const NEXT_LABEL: Record<Step, string> = { 1: "Next: what you did", 2: "Next: how to pay", 3: "Next: how it looks", 4: "Send it" };
const PART_STEP: Record<PaperPart, Step> = { who: 1, what: 2, pay: 3 };
const fmtWhole = (n: number) => Math.floor(n).toLocaleString("en-US");

/** Draws the eye to a box for a moment (the orange glow is `.field-flash` in globals.css). */
function flashField(el: HTMLElement) {
  el.classList.remove("field-flash");
  void el.offsetWidth;
  el.classList.add("field-flash");
  window.setTimeout(() => el.classList.remove("field-flash"), 1700);
}
const KIND_ICON: Record<PayKind, React.ComponentType<{ size?: number }>> = { mobile_money: Smartphone, bank: Landmark, link: Link2, cash: Banknote, other: Wallet };

/** a phone is narrower than md (768px); the editor lays itself out differently there */
function usePhone() {
  // null while the page is still loading (the server can't know the screen): the layout stays hidden on a phone
  // until the real answer is in, so it never flashes the computer layout first
  return useSyncExternalStore<boolean | null>(
    (cb) => { const m = window.matchMedia("(max-width: 767px)"); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => window.matchMedia("(max-width: 767px)").matches,
    () => null,
  );
}

/**
 * The invoice, as a card across the top while you edit on a phone. No phone frame: it is the same card your client gets,
 * scaled to fit the width. Not tappable; it follows every keystroke and scrolls to the part you are working on.
 */
function LivePreview({ children, step }: { children: React.ReactNode; step: Step }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setW(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // each step shows its own part of the invoice: who it is for, the lines, how to pay
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const sel = step === 1 ? '[data-part="who"]' : step === 2 ? '[data-part="what"]' : step === 3 ? '[data-part="pay"]' : "";
    const t = sel ? el.querySelector<HTMLElement>(sel) : null;
    const top = t ? Math.max(0, t.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 24) : 0;
    el.scrollTo({ top, behavior: "smooth" });
  }, [step]);
  const zoom = Math.min(1.3, Math.max(0.3, (w - 24) / 420));
  return (
    <div ref={box} className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden bg-[#F2F4F7]" aria-label="Live preview of your invoice" role="img">
      {w > 0 && (
        <div aria-hidden className="pointer-events-none mx-auto select-none py-3" style={{ zoom, width: 420 }}>{children}</div>
      )}
    </div>
  );
}

const SEGMENTS: [Step, string][] = [[1, "Client"], [2, "Items"], [3, "Pay"], [4, "Look"]];

const field = "rounded-[11px] border border-line bg-surface px-3 py-2.5 text-[13px] placeholder:text-muted/70 focus:border-ink";
const input = `w-full ${field}`;
const label = "mb-1.5 block text-[13px] font-semibold";

export function InvoiceEditor({
  initial, clients: initialClients, billing, owner, switchItems, publicUrl, demo, startStep = 1, otherCurrencies = [], home = "GHS", canHideCredit = true, sendLocked = false, sendGate, slotUsed = false, slotMax = 10, demoError,
}: {
  /** demo only: open with this save error showing (?err=paid or ?err=cancelled) */ demoError?: "money_recorded" | "cancelled";
  /** Starter whose slots for this cycle are all used: Send opens the upgrade window (an invoice that already used its slot can still be sent again) */ sendGate?: Gate;
  /** this invoice already used a slot of this cycle (it was sent) */ slotUsed?: boolean; slotMax?: number;
  /** Free (paid plans on): the invoice can be edited and opened, but not sent */ sendLocked?: boolean;
  initial: InvoiceRow; clients: ClientLite[]; billing: Required<Billing>; owner: PaperOwner; /** paid plans can switch the "Made with Rink" mark off */ canHideCredit?: boolean;
  switchItems: SwitchItem[]; publicUrl: string; demo?: boolean; startStep?: Step;
  /** the currencies of the owner's other invoices: a new one for them gets the "new currency" window, once */
  otherCurrencies?: Currency[];
  /** the currency of the owner's country: first in the list */
  home?: Currency;
}) {
  const [addedCurrencies, setAddedCurrencies] = useState<Currency[]>(billing.currencies ?? []);
  const [inv, setInv] = useState<Edit>({
    client_id: initial.client_id, number: initial.number, currency: initial.currency, issue_date: initial.issue_date,
    due_date: initial.due_date, items: initial.items.length ? initial.items : [{ id: newId(), title: "", qty: 1, price: 0 }],
    discount: initial.discount, discount_percent: initial.discount_percent ?? 0, tax_percent: initial.tax_percent, deposit_percent: initial.deposit_percent, note: initial.note, pay_ids: initial.pay_ids,
  });
  const [invStatus, setInvStatus] = useState<InvoiceStatus>(initial.status);
  // the "new currency" window: once per currency, remembered on this device
  const [newCur, setNewCur] = useState(false);
  useEffect(() => {
    if (otherCurrencies.length === 0 || otherCurrencies.includes(inv.currency)) return;
    try {
      const seen: string[] = JSON.parse(localStorage.getItem("rink-new-currency-seen") ?? "[]");
      if (seen.includes(inv.currency)) return;
      localStorage.setItem("rink-new-currency-seen", JSON.stringify([...seen, inv.currency]));
    } catch { /* no storage: show it each time */ }
    setNewCur(true);
  }, [inv.currency, otherCurrencies]);
  const [pay, setPay] = useState<PayMethod[]>(billing.pay);
  // this invoice's own look: changing a word or a column here changes only this invoice
  const [look, setLook] = useState<InvoiceLook>(() => lookOf(initial, billing));
  const [justSaved, setJustSaved] = useState<{ name: string; look: InvoiceLook }[]>([]); // templates saved in this visit, so a second save of the same look is noticed
  const tagline = look.tagline ?? billing.tagline;
  const [saveOpen, setSaveOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreBtn = useRef<HTMLButtonElement>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = (t: string) => { setToast(t); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(null), 5000); };
  const [clients, setClients] = useState<ClientLite[]>(initialClients);
  const [step, setStep] = useState<Step>(startStep);
  const [status, setStatus] = useState<Status>(demoError ? "error" : "saved"); // a draft is saved from the start
  const [error, setError] = useState(demoError === "money_recorded" ? amountsLocked(money(initial.currency, (initial.payments ?? []).reduce((s, p) => s + p.amount, 0) || 500)) : demoError === "cancelled" ? AMOUNTS_CANCELLED : "");
  const [errCode, setErrCode] = useState<"money_recorded" | "cancelled" | undefined>(demoError);
  const [fullOpen, setFullOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const planLock = usePlanLock();
  // Free cannot send a draft: the Send button opens the upgrade window instead
  const startSend = () => {
    if (sendLocked && invStatus === "draft") { planLock?.ask("invoices"); return; }
    if (sendGate?.full && invStatus === "draft" && !initial.sent_at) { setFullOpen(true); return; }
    setSending(true);
  };
  // on a phone the form fills the screen; Preview swaps it for the invoice itself
  const [showPaper, setShowPaper] = useState(false);
  // a click on a part of the invoice (a line, the client, a way to pay, the note) says which box to open and flash
  const [focus, setFocus] = useState<{ key: string; n: number } | null>(null);
  const pickPart = useCallback((p: PaperPart, target?: string) => {
    setStep(PART_STEP[p]);
    if (target) setFocus({ key: target, n: Date.now() });
  }, []);
  useEffect(() => {
    if (!focus) return;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    const go = () => {
      const el = document.querySelector<HTMLElement>(`[data-field="${focus.key}"]`);
      if (!el) { if (tries++ < 25) timer = setTimeout(go, 40); else setFocus(null); return; }
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      const input = el.matches("input,textarea,select") ? el : el.querySelector<HTMLElement>("input,textarea,select");
      input?.focus({ preventScroll: true });
      flashField(el);
      setFocus(null);
    };
    timer = setTimeout(go, 30);
    return () => clearTimeout(timer);
  }, [focus]);
  const phone = usePhone();
  const [snap, setSnap] = useState<Snap>("half");
  // a refused save explains itself in the panel: open the panel on a phone so the reason is on screen
  useEffect(() => { if (status === "error") setSnap((s) => (s === "peek" ? "half" : s)); }, [status]);

  // ───── saving: typing waits for a pause, like the page editor
  const inflight = useRef(0);
  const pending = useRef<InvoicePatch>({});
  const pendingBilling = useRef<Partial<Billing>>({});
  const pendingBrand = useRef<InvoiceLook | null>(null);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  // set while the last save of the invoice itself was refused: the error stays on screen until it is fixed
  const failed = useRef(false);
  // "I understand the client will see the new amounts": asked once when a sent invoice's amounts change, then the editing session goes on
  const editOk = useRef(false);
  const [confirmEdit, setConfirmEdit] = useState(false);
  const [understood, setUnderstood] = useState(false);

  const track = useCallback(async <T extends { ok: boolean; error?: string }>(p: Promise<T>) => {
    inflight.current++;
    setStatus("saving");
    let r: T;
    try { r = await p; } catch { r = { ok: false, error: whyFailed("save your invoice") } as unknown as T; }
    inflight.current--;
    if (!r.ok) { setStatus("error"); setError(r.error ?? "We couldn’t save your invoice. Try again in a moment."); setErrCode((r as { code?: "money_recorded" | "cancelled" }).code); }
    else if (inflight.current === 0 && !failed.current) { setStatus("saved"); setError(""); setErrCode(undefined); }
    return r;
  }, []);

  const flushInvoice = useCallback(() => {
    timers.current.delete("inv");
    const p = pending.current;
    pending.current = {};
    if (demo || !Object.keys(p).length) { if (demo) setStatus("saved"); return; }
    track(saveInvoice(initial.id, p, editOk.current ? { confirmEdit: true } : {})).then((r) => {
      if (!r.ok) {
        // keep what was refused (a number already used, a blank number) so it is not lost, and keep the error showing
        failed.current = true;
        pending.current = { ...p, ...pending.current };
        // the invoice was sent: ask before the new amounts reach the client
        if (r.needsConfirm) setConfirmEdit(true);
      } else {
        failed.current = false;
        if (inflight.current === 0) { setStatus("saved"); setError(""); }
      }
    });
  }, [demo, initial.id, track]);
  const flushBilling = useCallback(() => {
    timers.current.delete("billing");
    const p = pendingBilling.current;
    pendingBilling.current = {};
    if (demo || !Object.keys(p).length) { if (demo) setStatus("saved"); return; }
    track(saveBilling(p));
  }, [demo, track]);

  const flushBrand = useCallback(() => {
    timers.current.delete("brand");
    const l = pendingBrand.current;
    pendingBrand.current = null;
    if (demo || !l) return;
    track(saveBrand(l));
  }, [demo, track]);

  const later = (key: "inv" | "billing" | "brand", fn: () => void, ms: number) => {
    const t = timers.current.get(key);
    if (t) clearTimeout(t);
    timers.current.set(key, setTimeout(fn, ms));
  };

  // ───── undo and redo (⌘Z / ⇧⌘Z, and the ↶ ↷ buttons)
  const hist = useHistory();
  const invRef = useRef(inv);
  const billRef = useRef({ pay, look });

  const patch = (p: Partial<Edit>, ms = 650) => {
    const before = Object.fromEntries(Object.keys(p).map((k) => [k, invRef.current[k as keyof Edit]])) as Partial<Edit>;
    hist.record({ label: "invoice", key: `i:${Object.keys(p).sort().join()}`, undo: () => patch(before, 0), redo: () => patch(p, 0) });
    invRef.current = { ...invRef.current, ...p };
    setInv((cur) => ({ ...cur, ...p }));
    pending.current = { ...pending.current, ...(p as InvoicePatch) };
    later("inv", flushInvoice, ms);
  };
  const patchBilling = (p: Partial<Billing>, ms = 500) => {
    const cur = billRef.current as Partial<Billing>;
    const before = Object.fromEntries(Object.keys(p).map((k) => [k, cur[k as keyof Billing]])) as Partial<Billing>;
    hist.record({ label: "invoice look", key: `bl:${Object.keys(p).sort().join()}`, undo: () => patchBilling(before, 0), redo: () => patchBilling(p, 0) });
    billRef.current = { ...billRef.current, ...(p as object) } as typeof billRef.current;
    if (p.pay) setPay(p.pay);
    if (p.pay) { pendingBilling.current = { ...pendingBilling.current, pay: p.pay }; later("billing", flushBilling, ms); }
    if (p.look) {
      // the look belongs to this invoice; the colour, font, logo and line under the name are also remembered for the next one
      setLook(p.look);
      pending.current = { ...pending.current, look: p.look };
      later("inv", flushInvoice, ms);
      pendingBrand.current = p.look;
      later("brand", flushBrand, ms + 300);
    }
  };

  // never lose an edit when leaving
  useEffect(() => {
    const map = timers.current;
    const warn = (e: BeforeUnloadEvent) => { if (map.size || inflight.current) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      if (map.has("inv")) { clearTimeout(map.get("inv")); flushInvoice(); }
      if (map.has("billing")) { clearTimeout(map.get("billing")); flushBilling(); }
      if (map.has("brand")) { clearTimeout(map.get("brand")); flushBrand(); }
    };
  }, [flushInvoice, flushBilling, flushBrand]);

  useUndoKeys(hist.undo, hist.redo, !sending);
  const undoBtns = (cls: string) => (
    <span className={cls}>
      <button type="button" onClick={hist.undo} disabled={!hist.canUndo} aria-label="Undo" title="Undo (⌘Z)" className="hit grid h-9 w-9 place-items-center rounded-xl border border-line bg-surface hover:bg-subtle disabled:opacity-35"><Undo2 size={16} /></button>
      <button type="button" onClick={hist.redo} disabled={!hist.canRedo} aria-label="Redo" title="Redo (⇧⌘Z)" className="hit grid h-9 w-9 place-items-center rounded-xl border border-line bg-surface hover:bg-subtle disabled:opacity-35"><Redo2 size={16} /></button>
    </span>
  );

  // picking a client numbers a draft from that client's own count (KWA-001, KWA-002 ...)
  const pickClient = async (id: string) => {
    let number: string | undefined;
    if (!demo && invStatus === "draft") { const r = await suggestInvoiceNumber(initial.id, id); if (r.ok && r.number) number = r.number; }
    patch({ client_id: id, ...(number ? { number } : {}) }, 0);
  };
  // a client removed from the list after the invoice was sent: the invoice still shows who it was sent to (the copy kept on it)
  const client = clients.find((c) => c.id === inv.client_id) ?? (!inv.client_id && initial.client?.name ? { id: "", name: initial.client.name, email: initial.client.email ?? "", phone: initial.client.phone ?? "", invoices: 0 } : null);
  // once sent, the client and the number stay (a sent invoice cannot be turned into a new one); words and amounts can still be fixed
  // the sent-invoice lock only applies while paid plans are on (like the database trigger); with limits off nothing is locked
  const sentLockedClient = !!planLock?.enforced && (invStatus !== "draft" || Boolean(initial.sent_at));
  const t = totals(inv);
  const shown = shownStatus({ status: invStatus, due_date: inv.due_date });
  const payOn = payFor(inv, pay);
  const paid = (initial.payments ?? []).reduce((s, p) => s + p.amount, 0);

  // rough A4 page count: about 14 lines fit on page one (the header and the pay box take the rest), about 24 on each page after
  const lineCount = inv.items.filter((i) => i.title.trim() || i.price > 0).length;
  const pages = lineCount <= 14 ? 1 : 1 + Math.ceil((lineCount - 14) / 24);
  const warnings = [
    !client && "Pick who it is for (step 1).",
    !inv.items.some((i) => i.title.trim() && i.price > 0) && "Add what you did and a price (step 2).",
    payOn.length === 0 && "Switch on at least one way to pay (step 3).",
    pages > 1 && `On paper this will be about ${pages} pages. That is fine, the lines just carry on to the next page.`,
  ].filter(Boolean) as string[];

  const goNext = () => {
    if (step === 4) { startSend(); return; }
    setStep((s) => (s + 1) as Step);
  };

  const paper = (
    <InvoicePaper
      inv={{ ...inv, status: invStatus }} client={client} owner={{ ...owner, tagline }} pay={payOn} look={look} paid={paid}
      highlight={step === 1 ? "who" : step === 2 ? "what" : step === 3 ? "pay" : null}
      onPick={pickPart}
      className={step === 4 ? "ring-2 ring-accent" : undefined}
    />
  );

  const extras = (
    <>
      {sendGate && <UpgradeDialog gate={sendGate} open={fullOpen} onClose={() => setFullOpen(false)} />}
      <NewCurrencyNotice open={newCur} currency={inv.currency} before={otherCurrencies} analyticsHref={demo ? "/demo/dash/invoices/analytics" : "/dashboard/invoices/analytics"} onClose={() => setNewCur(false)} />
      <Dialog open={confirmEdit} onClose={() => setConfirmEdit(false)} width={480} title="Change the amounts?" sub="This invoice was already sent, so your client may have seen it.">
        <p className="text-sm leading-relaxed">If you carry on, they will see the new amounts. Their invoice will also say &ldquo;Updated on {niceDate(new Date().toISOString())}&rdquo;.</p>
        <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-xl bg-app px-3.5 py-3 text-[13px] font-medium">
          <input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#FF5A36]" />
          I understand the client will see the new amounts
        </label>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => { pending.current = {}; failed.current = false; window.location.reload(); }}
            className="min-h-11 rounded-xl border border-line px-4 py-2.5 text-[13px] font-semibold hover:bg-subtle">Keep the old amounts</button>
          <button type="button" disabled={!understood}
            onClick={() => { editOk.current = true; failed.current = false; setConfirmEdit(false); setError(""); setErrCode(undefined); flushInvoice(); }}
            className="min-h-11 rounded-xl bg-accent px-4 py-2.5 text-[13px] font-semibold text-white hover:brightness-95 disabled:opacity-50">Save the new amounts</button>
        </div>
      </Dialog>
      {saveOpen && <SaveTemplateWindow look={look} twin={lookTwin(look, billing, justSaved)} demo={demo} onClose={() => setSaveOpen(false)} onSaved={(name, updated) => { setJustSaved((l) => [...l.filter((x) => x.name !== name), { name, look }]); setSaveOpen(false); say(updated ? `Updated “${name}”. Pick it when you start a new invoice.` : `Saved “${name}”. Pick it when you start a new invoice.`); }} />}
      {toast && <div role="status" className="fixed left-1/2 top-[76px] z-[70] flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-2.5 rounded-xl bg-ink px-4 py-3 text-[13.5px] font-medium text-white shadow-lg"><span className="font-bold text-[#17B26A]">✓</span>{toast}</div>}
    </>
  );

  const sendSheet = (
    <SendSheet demo={demo} onClose={() => setSending(false)} onSent={() => setInvStatus("sent")}
          info={{
            id: initial.id, number: inv.number, url: publicUrl, total: money(inv.currency, t.total),
            // "due 2 Dec" (Figma F7); paid or cancelled ones say so instead
            due: invStatus === "paid" || invStatus === "cancelled" || !inv.due_date
              ? dueText({ status: invStatus === "draft" ? "sent" : invStatus, due_date: inv.due_date, paid_at: initial.paid_at, cancelled_at: initial.cancelled_at })
              : `due ${new Date(`${inv.due_date}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`,
            status: invStatus, ownerName: owner.name, client, warnings, docWord: word(look, "doc"), currency: inv.currency,
          }} />
  );

  // what a change costs on their records (owner, 18 Dec): a sent invoice is already with the client; money recorded locks the amounts
  const wasSent = invStatus !== "draft" || Boolean(initial.sent_at);
  const detailHref = demo ? `/demo/dash/invoices/${initial.id}` : `/dashboard/invoices/${initial.id}`;
  const costNotes = wasSent && step === 2 && (
    <div className="space-y-2" data-testid="cost-notes">
      {paid > 0
        ? (
          <p role="status" className="rounded-xl bg-[#FFFAEB] px-3.5 py-3 text-[13px] leading-[18px] text-[#B54708]">
            {EDIT_PAID_NOTE(money(inv.currency, paid))} The amounts can’t change while money is recorded.{" "}
            <Link href={detailHref} className="font-semibold underline">Undo the payment</Link> first if you need to change them.
          </p>
        )
        : <p role="status" className="rounded-xl bg-[#FFFAEB] px-3.5 py-3 text-[13px] leading-[18px] text-[#B54708]">{EDIT_SENT_NOTE(client?.name ?? "")}</p>}
      {slotUsed && <p className="px-1 text-xs leading-4 text-muted">{slotUsedLine(slotMax)}</p>}
    </div>
  );
  // the full reason a save was refused, wrapped over as many lines as it needs, with what they can do next (never cut off with "…")
  const errorBanner = status === "error" && error && !confirmEdit && (
    <div role="alert" data-testid="save-error" className="space-y-2.5 whitespace-normal break-words rounded-xl bg-[#FEF3F2] px-3.5 py-3 text-[13px] leading-[18px] text-[#B42318]">
      <p className="font-semibold">Couldn’t save your change</p>
      <p>{error}</p>
      {(errCode === "money_recorded" || errCode === "cancelled") && (
        <div className="flex flex-wrap gap-2">
          <Link href={detailHref} className="inline-flex min-h-9 items-center rounded-xl bg-white px-3.5 text-[13px] font-semibold text-ink hover:bg-subtle">{errCode === "money_recorded" ? "Undo payment" : "Open the invoice"}</Link>
          <button type="button" onClick={() => { pending.current = {}; failed.current = false; window.location.reload(); }}
            className="inline-flex min-h-9 items-center rounded-xl border border-[#F4C7C3] px-3.5 text-[13px] font-semibold hover:bg-white">Keep the amounts as they are</button>
        </div>
      )}
    </div>
  );
  const stepBody = (
    <>
      {errorBanner}
      {costNotes}
      {sendLocked && invStatus === "draft" && (
        <PlanNotice tone="info" title={SEND_NEEDS_PLAN} action={<LockTrigger lock="invoices" className={noticeBtn}>Upgrade</LockTrigger>} />
      )}
            {step === 1 && <WhoStep locked={sentLockedClient && (Boolean(client) || Boolean(initial.bill_to))} inv={inv} patch={patch} clients={clients} client={client} demo={demo} focus={focus} home={home} added={addedCurrencies}
              onAddCurrency={(c) => { if (addedCurrencies.includes(c)) return; const next = [...addedCurrencies, c].slice(-12); setAddedCurrencies(next); if (!demo) void saveBilling({ currencies: next }); }}
              onClientAdded={(c) => { setClients((cs) => [...cs, c]); void pickClient(c.id); }} onPick={pickClient} />}
            {step === 2 && <WhatStep inv={inv} look={look} patch={patch} total={t.total} deposit={t.deposit} />}
            {step === 3 && <PayStep home={home} inv={inv} patch={patch} pay={pay} setPay={(p) => patchBilling({ pay: p })} focus={focus} />}
            {step === 4 && <LookStep look={look} setLook={(l, ms) => {
              patchBilling({ look: l }, ms);
              // without a Quantity column every line is "one": the amount of each line is kept (quantity × price becomes the price), so the total does not change
              if (!showsColumn(l, "qty") && invRef.current.items.some((i) => i.qty !== 1)) {
                patch({ items: invRef.current.items.map((i) => ({ ...i, qty: 1, price: round2(i.qty * i.price) })) }, 0);
                say("Each line now shows its full amount, so the total is the same. Undo brings the quantities back.");
              }
            }} tagline={tagline} setTagline={(v) => patchBilling({ look: { ...billRef.current.look, tagline: v } }, 700)} avatar={owner.avatar} demo={demo} track={track} canHideCredit={canHideCredit} />}
    </>
  );

  if (phone) {
    const listHref = demo ? "/demo/dash/invoices" : "/dashboard/invoices";
    const paperOn = (
      <InvoicePaper
        inv={{ ...inv, status: invStatus }} client={client} owner={{ ...owner, tagline }} pay={payOn} look={look} paid={paid}
      />
    );
    const pickSeg = (n: Step) => { setStep(n); if (snap === "peek") setSnap("half"); };
    return (
      <div className="fixed inset-0 z-40 flex flex-col bg-surface">
        <header className="flex h-14 shrink-0 items-center gap-1.5 border-b border-line bg-surface px-2">
          <Link href={listHref} aria-label="Close and go to all invoices" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink hover:bg-subtle"><X size={20} /></Link>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate font-display text-[15px] font-bold">{inv.number}</p>
            <p className="flex min-w-0 items-center gap-1 text-xs">
              {client && <span className="min-w-0 truncate text-muted">{client.name} ·</span>}
              {status === "saving" ? <span className="inline-flex items-center gap-1 text-muted"><Loader2 size={12} className="animate-spin" /> Saving…</span>
                : status === "error" ? <span role="alert" className="block whitespace-nowrap font-semibold text-danger">Not saved</span>
                : <span className="inline-flex items-center gap-1 font-medium text-ok-ink"><Check size={12} /> Saved</span>}
            </p>
          </div>
          <div className="relative shrink-0">
            <button ref={moreBtn} type="button" aria-label="More" aria-expanded={moreOpen} onClick={() => setMoreOpen((v) => !v)} className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-surface text-ink"><MoreHorizontal size={20} /></button>
            <FloatingMenu anchorRef={moreBtn} open={moreOpen} onClose={() => setMoreOpen(false)} width={200}>
              <button role="menuitem" type="button" className="w-full rounded-lg px-3 py-3 text-left text-sm font-medium hover:bg-subtle" onClick={() => { setMoreOpen(false); setSaveOpen(true); }}>Save as template</button>
              {invStatus === "draft" && <button role="menuitem" type="button" className="w-full rounded-lg px-3 py-3 text-left text-sm font-medium text-danger hover:bg-subtle" onClick={() => { setMoreOpen(false); setDeleting(true); }}>Delete draft</button>}
            </FloatingMenu>
          </div>
          {deleting && <DeleteInvoice open onClose={() => setDeleting(false)} id={initial.id} number={inv.number} demo={demo} />}
          <button type="button" onClick={() => setShowPaper((v) => !v)} aria-pressed={showPaper} aria-label={showPaper ? "Back to editing" : "Preview the invoice"}
            className={cx("inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold max-[379px]:w-11 max-[379px]:px-0", showPaper ? "border-ink bg-ink text-white" : "border-line bg-surface")}>
            {showPaper ? <><Pencil size={15} /> <span className="max-[379px]:sr-only">Edit</span></> : <><Eye size={16} /> <span className="max-[379px]:sr-only">Preview</span></>}
          </button>
          <button type="button" onClick={startSend} aria-label={sendGate?.full && invStatus === "draft" ? "Send (all slots used)" : "Send"} className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent text-white"><Send size={17} />{sendGate?.full && invStatus === "draft" && !initial.sent_at && <span className="absolute -right-1 -top-1 rounded-full bg-ink px-1.5 py-0.5 text-[9px] font-bold leading-none">Full</span>}</button>
        </header>

        {showPaper ? (
          <div className="min-h-0 flex-1 overflow-y-auto bg-[#F2F4F7] px-4 pb-8 pt-5">
            <p className="mb-3.5 text-center text-xs text-muted">This is what your client will see</p>
            <div className={cx("mx-auto w-full", look.layout === "side" ? "max-w-[780px]" : "max-w-[520px]")}>
              <InvoicePaper inv={{ ...inv, status: invStatus }} client={client} owner={{ ...owner, tagline }} pay={payOn} look={look} paid={paid}
                highlight={null} onPick={(p, target) => { pickPart(p, target); setShowPaper(false); }} />
            </div>
            <button type="button" onClick={() => setShowPaper(false)} className="mx-auto mt-4 flex min-h-11 items-center gap-1.5 rounded-full bg-ink px-5 text-sm font-semibold text-white"><Pencil size={15} /> Back to editing</button>
          </div>
        ) : (
          <>
            <LivePreview step={step}>{paperOn}</LivePreview>
            <BottomSheet inline bare onClose={() => setSnap("peek")} snap={snap} onSnap={setSnap} half={Math.round((typeof window === "undefined" ? 812 : window.innerHeight) * 0.5)} peek={170} topGap={72}
              footer={(
                <div className="flex items-center gap-2.5">
                  {step > 1 && <button type="button" onClick={() => setStep((x) => (x - 1) as Step)} className="inline-flex h-11 items-center rounded-xl border border-line px-4 text-sm font-semibold">Back</button>}
                  <span className="min-w-0 flex-1 truncate text-right text-sm"><span className="text-muted">Total </span><span className="font-display font-bold">{money(inv.currency, t.total)}</span></span>
                  <button type="button" onClick={goNext}
                    className={cx("inline-flex h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold text-white", step === 4 ? "bg-accent" : "bg-ink")}>
                    {step === 4 ? <><Send size={15} /> Send it</> : <>Next <ArrowRight size={15} /></>}
                  </button>
                </div>
              )}>
              <div className="sticky top-0 z-10 flex items-center gap-1.5 bg-surface px-4 pb-2 pt-1">
                <div className="flex min-w-0 flex-1 rounded-xl bg-subtle p-1" role="tablist">
                  {SEGMENTS.map(([n, l]) => (
                    <button key={n} type="button" role="tab" aria-selected={step === n} onClick={() => pickSeg(n)}
                      className={cx("hit h-9 min-w-0 flex-1 rounded-[9px] text-[13px]", step === n ? "bg-surface font-semibold" : "font-medium text-muted")}>{l}</button>
                  ))}
                </div>
                {undoBtns("flex items-center gap-1")}
              </div>
              <div className="min-w-0 space-y-4 overflow-x-hidden px-5 pb-6 pt-2">{stepBody}</div>
            </BottomSheet>
          </>
        )}

        {sending && sendSheet}
        {extras}
      </div>
    );
  }

  return (
    <div className={cx("-mb-24 md:mb-0 lg:flex lg:h-dvh lg:flex-col", phone === null && "max-md:invisible")}>
      {/* top bar */}
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-surface px-3 py-3 md:px-5 lg:static lg:h-16 lg:gap-3 lg:px-7 lg:py-0">
        <InvoiceSwitcher current={initial.id} items={switchItems} demo={demo} />
        <SaveStatus status={status} />
        {undoBtns("hidden items-center gap-1.5 lg:flex")}
        <span className="flex-1" />
        <span className="hidden sm:flex"><StatusPill status={shown} /></span>
        <button type="button" onClick={() => setSaveOpen(true)} aria-label="Save as template" title="Save as template" className="hidden shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-line bg-surface px-3 py-2 text-sm font-semibold hover:bg-subtle md:inline-flex xl:px-3.5">
          <Bookmark size={16} /> <span className="hidden xl:inline">Save as template</span>
        </button>
        {invStatus === "draft" && (
          <DeleteInvoice id={initial.id} number={inv.number} demo={demo} aria-label="Delete draft"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-surface text-muted transition hover:border-[#F4C7C3] hover:bg-[#FEE4E2] hover:text-danger active:scale-95">
            <Trash2 size={16} />
          </DeleteInvoice>
        )}
        <a href={publicUrl} target="_blank" rel="noopener noreferrer" aria-label="Preview"
          className="hidden items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold hover:bg-subtle lg:inline-flex">
          <Eye size={16} /> Preview
        </a>
        <button type="button" onClick={() => setShowPaper((v) => !v)} aria-pressed={showPaper} aria-label={showPaper ? "Back to editing" : "Preview the invoice"}
          className={cx("inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold lg:hidden", showPaper ? "border-ink bg-ink text-white" : "border-line bg-surface")}>
          {showPaper ? <><Pencil size={15} /> <span className="hidden min-[400px]:inline">Edit</span></> : <><Eye size={16} /> <span className="hidden min-[400px]:inline">Preview</span></>}
        </button>
        <button type="button" onClick={startSend} className="inline-flex items-center gap-2 rounded-xl bg-accent px-3 py-2 text-sm font-semibold text-white hover:brightness-95 md:px-4">
          {sendLocked && invStatus === "draft" ? <Lock size={16} /> : <Send size={16} />} Send
          {sendGate?.full && invStatus === "draft" && !initial.sent_at && <span className="rounded-full bg-white/25 px-2 py-0.5 text-[10px] font-bold leading-none">Full</span>}
        </button>
      </header>

      <div className="flex flex-col lg:min-h-0 lg:flex-1 lg:flex-row">
        {/* canvas: the invoice itself */}
        <div className={cx("bg-[#F2F4F7] px-4 pb-8 pt-5 lg:flex-1 lg:overflow-y-auto lg:pb-10", !showPaper && "max-lg:hidden", showPaper && "max-lg:min-h-[calc(100dvh-61px)]")}>
          <p className="mb-3.5 text-center text-xs text-muted"><span className="hidden lg:inline">{STEPS[step - 1].hint}</span><span className="lg:hidden">This is what your client will see</span></p>
          <div className={cx("relative mx-auto w-full", look.layout === "side" ? "max-w-[780px]" : "max-w-[520px]")}>{paper}</div>
          <button type="button" onClick={() => setShowPaper(false)} className="mx-auto mt-4 flex items-center gap-1.5 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white lg:hidden"><Pencil size={15} /> Back to editing</button>
        </div>

        {/* inspector */}
        <aside className={cx("flex min-h-[calc(100dvh-61px)] flex-col bg-surface lg:min-h-0 lg:w-[360px] xl:w-[420px] lg:shrink-0 lg:border-l lg:border-line", showPaper && "max-lg:hidden")}>
          <div className="sticky top-[61px] z-20 bg-surface px-5 pb-3.5 pt-4 lg:static lg:pt-[18px]">
            <StepTabs step={step} onStep={setStep} />
          </div>
          <div className="min-w-0 flex-1 space-y-4 overflow-x-hidden px-5 pb-6 lg:min-h-0 lg:overflow-y-auto">
            {stepBody}
          </div>
          <div className="sticky bottom-0 flex items-center gap-2.5 border-t border-line bg-surface px-5 pb-[max(env(safe-area-inset-bottom),18px)] pt-3.5 lg:static">
            <span className="text-xs text-muted">Step {step} of 4</span>
            {undoBtns("flex items-center gap-1.5 lg:hidden")}
            <span className="flex-1" />
            {step > 1 && <button type="button" onClick={() => setStep((s) => (s - 1) as Step)} className="rounded-[11px] border border-line px-3.5 py-2 text-[13px] font-semibold hover:bg-subtle">Back</button>}
            <button type="button" onClick={goNext}
              className={cx("inline-flex items-center gap-1.5 rounded-[11px] px-3.5 py-2 text-[13px] font-semibold text-white", step === 4 ? "bg-accent hover:brightness-95" : "bg-ink hover:bg-ink/90")}>
              {step === 4 ? <><Send size={15} /> {NEXT_LABEL[4]}</> : <>{NEXT_LABEL[step]} <ArrowRight size={15} /></>}
            </button>
          </div>
        </aside>
      </div>

      {sending && sendSheet}
      {extras}
    </div>
  );
}

function SaveStatus({ status }: { status: Status; error?: string }) {
  if (status === "saving") return <span className="hidden items-center gap-1.5 text-xs font-medium text-muted sm:inline-flex"><Loader2 size={14} className="animate-spin" /> Saving…</span>;
  if (status === "saved") return <span className="hidden items-center gap-1.5 text-xs font-medium text-ok-ink sm:inline-flex"><Check size={14} /> Saved</span>;
  if (status === "error") return <span role="alert" className="text-xs font-medium text-danger">Couldn’t save. See why in the panel.</span>;
  return null;
}

function StepTabs({ step, onStep }: { step: Step; onStep: (s: Step) => void }) {
  return (
    <div className="flex rounded-xl bg-subtle p-1" role="tablist">
      {STEPS.map((s) => {
        const on = s.n === step, done = s.n < step;
        return (
          <button key={s.n} type="button" role="tab" aria-selected={on} onClick={() => onStep(s.n)}
            className={cx("hit flex flex-1 items-center justify-center gap-1.5 rounded-[9px] py-[7px] text-[13px]", on ? "bg-surface font-semibold" : done ? "font-medium text-ink" : "font-medium text-muted hover:text-ink")}>
            <span className={cx("grid h-[18px] w-[18px] place-items-center rounded-full text-xs font-bold", done ? "bg-ok text-white" : on ? "bg-ink text-white" : "bg-line text-muted")}>
              {done ? <Check size={11} strokeWidth={3} /> : s.n}
            </span>
            {s.label}
          </button>
        );
      })}
    </div>
  );
}

// ───────────────────────── 1 · who and when
function WhoStep({ inv, patch, clients, client, onClientAdded, onPick, demo, focus, home, added, onAddCurrency, locked = false }: {
  /** the invoice was sent: its client and number can no longer change */ locked?: boolean;
  inv: Edit; patch: (p: Partial<Edit>, ms?: number) => void; clients: ClientLite[]; client: ClientLite | null;
  onClientAdded: (c: ClientLite) => void; onPick: (id: string) => void | Promise<void>; demo?: boolean; focus?: { key: string; n: number } | null;
  home: Currency; added: Currency[]; onAddCurrency: (c: Currency) => void;
}) {
  const [picking, setPicking] = useState(!client);
  // tapping the client on the invoice opens the box to change them
  useEffect(() => { if (focus?.key === "client" && !locked) setPicking(true); }, [focus, locked]);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [upgrade, setUpgrade] = useState<"clients" | "moreClients" | null>(null);
  const found = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (s ? clients.filter((c) => `${c.name} ${c.email}`.toLowerCase().includes(s)) : clients).slice(0, 6);
  }, [clients, q]);
  const exact = clients.some((c) => c.name.toLowerCase() === q.trim().toLowerCase());
  const days = inv.due_date ? daysBetween(inv.issue_date, inv.due_date) : null;

  const save = async () => {
    const name = q.trim();
    if (!name) return;
    setBusy(true); setErr("");
    if (demo) { onClientAdded({ id: newId(), name, email, phone, invoices: 0 }); setBusy(false); setPicking(false); setAdding(false); return; }
    const r = await addClient({ name, email, phone });
    setBusy(false);
    if (!r.ok) { setErr(r.error); setUpgrade(r.upgrade ?? null); return; }
    onClientAdded({ id: r.client.id, name: r.client.name, email: r.client.email, phone: r.client.phone, invoices: 0 });
    setPicking(false); setAdding(false); setQ(""); setEmail(""); setPhone("");
  };

  return (
    <>
      <div>
        <span className={label}>Who is this for?</span>
        {!picking && client ? (
          <div className="flex items-center gap-2.5 rounded-xl bg-app p-3">
            <Avatar name={client.name} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{client.name}</span>
              <span className="block truncate text-xs text-muted">{client.email || client.phone || "No email or phone yet"}</span>
            </span>
            {!locked && <button type="button" onClick={() => { setPicking(true); setQ(""); }} className="hit rounded-[9px] border border-line bg-surface px-3 py-2.5 text-xs font-semibold hover:bg-subtle sm:px-2.5 sm:py-1.5">Change</button>}
          </div>
        ) : (
          <div>
            <label className="flex items-center gap-2 rounded-[11px] border border-ink bg-surface px-3 py-2.5">
              <Search size={15} className="text-muted" />
              <input autoFocus data-field="client" maxLength={80} value={q} onChange={(e) => { setQ(e.target.value); setAdding(false); }} placeholder="Type a name"
                className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted/70" aria-label="Who is this for?" />
              {client && <button type="button" aria-label="Keep the current client" onClick={() => setPicking(false)} className="text-muted hover:text-ink"><X size={15} /></button>}
            </label>
            <div className="mt-1.5 rounded-xl border border-line bg-surface p-1.5 shadow-[0_6px_16px_rgba(0,0,0,0.06)]">
              {found.length > 0 && <p className="px-2 pb-1 pt-1.5 text-xs font-medium text-muted">Your clients</p>}
              {found.map((c) => (
                <button key={c.id} type="button" onClick={() => { void onPick(c.id); setPicking(false); }}
                  className={cx("flex w-full items-center gap-2.5 rounded-[9px] p-2 text-left", c.id === inv.client_id ? "bg-subtle" : "row-tap")}>
                  <Avatar name={c.name} size={30} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">{c.name}</span>
                    <span className="block truncate text-xs text-muted">{c.email || c.phone}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted">{c.invoices === 1 ? "1 invoice" : `${c.invoices} invoices`}</span>
                </button>
              ))}
              {found.length === 0 && !q.trim() && <p className="px-2 py-2 text-xs text-muted">Type their name. You only do this once: next time you just pick them.</p>}
              {q.trim() && !exact && !adding && (
                <button type="button" onClick={() => setAdding(true)} className="flex w-full items-center gap-2 rounded-[9px] border-t border-subtle px-2.5 py-2.5 text-left text-[13px] font-semibold text-accent hover:bg-accent-soft">
                  <Plus size={15} /> Add “{q.trim()}” as a new client
                </button>
              )}
              {adding && (
                <div className="space-y-2 border-t border-subtle p-2">
                  <p className="text-xs font-semibold">New client: {q.trim()}</p>
                  <input value={email} maxLength={120} onChange={(e) => setEmail(e.target.value)} placeholder="Email (optional)" type="email" className={input} />
                  <input value={phone} maxLength={40} onChange={(e) => setPhone(e.target.value)} placeholder="WhatsApp number with country code (optional)" inputMode="tel" className={input} />
                  {err && <p className="text-xs font-medium text-danger">{err}</p>}
                  {err && upgrade && <LockTrigger lock={upgrade} className="inline-flex items-center gap-1.5 rounded-[10px] bg-ink px-3 py-2 text-xs font-semibold text-white"><Lock size={13} aria-hidden /> Upgrade</LockTrigger>}
                  <button type="button" disabled={busy} onClick={save} className="inline-flex items-center gap-1.5 rounded-[10px] bg-ink px-3 py-2 text-xs font-semibold text-white disabled:opacity-60">
                    {busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Save client
                  </button>
                </div>
              )}
            </div>
            <p className="mt-1.5 text-xs text-muted">New clients are saved, so next time you just pick them.</p>
          </div>
        )}
      </div>

      {locked && <p role="note" className="-mt-2 rounded-[10px] bg-app px-3 py-2 text-xs leading-[17px] text-muted">{SENT_STAYS} You can still fix the lines and the prices.</p>}
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] gap-2.5 md:grid-cols-2">
        <label className="block"><span className={label}>Invoice number</span>
          <input value={inv.number} maxLength={INVOICE_LIMITS.number} readOnly={locked} aria-readonly={locked} onChange={(e) => patch({ number: e.target.value })} className={cx(input, "font-semibold", locked && "cursor-not-allowed bg-app text-muted")} /></label>
        <label className="block"><span className={label}>Currency</span>
          <CurrencyPicker value={inv.currency} home={home} added={added} className={input}
            onChange={(c) => patch({ currency: c }, 0)}
            onAdd={onAddCurrency} /></label>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <label className="block"><span className={label}>Date</span>
          <DateBox value={inv.issue_date} onChange={(v) => v && patch({ issue_date: v, ...(days !== null ? { due_date: addDays(v, days) } : {}) }, 0)} /></label>
        <label className="block"><span className={label}>Due</span>
          <DateBox value={inv.due_date ?? ""} min={inv.issue_date} onChange={(v) => patch({ due_date: v || null }, 0)} /></label>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {DUE_CHOICES.map((d) => (
          <button key={d.days} type="button" onClick={() => patch({ due_date: addDays(inv.issue_date, d.days) }, 0)}
            className={cx("hit rounded-full px-3.5 py-2.5 text-xs font-semibold sm:px-3 sm:py-1.5", days === d.days ? "bg-ink text-white" : "border border-line bg-surface hover:bg-subtle")}>{d.label}</button>
        ))}
      </div>
    </>
  );
}

// ───────────────────────── 2 · what you did
function WhatStep({ inv, look, patch, total, deposit }: { inv: Edit; look: InvoiceLook; patch: (p: Partial<Edit>, ms?: number) => void; total: number; deposit: number }) {
  const showQty = showsColumn(look, "qty");
  const extras = look.columns?.extras ?? [];
  const [discountOn, setDiscountOn] = useState(inv.discount > 0 || (inv.discount_percent ?? 0) > 0);
  const [byPercent, setByPercent] = useState((inv.discount_percent ?? 0) > 0);
  // switching between an amount and a percentage keeps the same discount, just said the other way
  const switchDiscount = (toPercent: boolean) => {
    if (toPercent === byPercent) return;
    setByPercent(toPercent);
    if (toPercent) patch({ discount_percent: subtotal > 0 ? Math.min(100, round2((inv.discount / subtotal) * 100)) : 0, discount: 0 }, 0);
    else patch({ discount: round2((subtotal * (inv.discount_percent ?? 0)) / 100), discount_percent: 0 }, 0);
  };
  const [taxOn, setTaxOn] = useState(inv.tax_percent > 0);
  const sym = CURRENCIES[inv.currency].symbol;
  const setItems = (items: InvoiceItem[], ms?: number) => patch({ items }, ms);
  // a change that would take the invoice over what it can hold is refused, with a word about it
  const [tooBig, setTooBig] = useState(false);
  useEffect(() => { if (!tooBig) return; const t = window.setTimeout(() => setTooBig(false), 6000); return () => window.clearTimeout(t); }, [tooBig]);
  const edit = (id: string, p: Partial<InvoiceItem>): boolean => {
    const next = inv.items.map((i) => (i.id === id ? { ...i, ...p } : i));
    if (overTotalLimit(next)) { setTooBig(true); return false; }
    setTooBig(false);
    setItems(next);
    return true;
  };
  const atCap = inv.items.length >= INVOICE_LIMITS.items;
  const subtotal = totals(inv).subtotal;
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= inv.items.length) return;
    const next = [...inv.items];
    [next[i], next[j]] = [next[j], next[i]];
    setItems(next, 0);
  };
  // a copy of a line sits right under it, with the same words and price, ready to change
  const [added, setAdded] = useState<string | null>(null);
  const duplicate = (i: number) => {
    if (atCap) return;
    const copy = { ...inv.items[i], id: newId() };
    const next = [...inv.items];
    next.splice(i + 1, 0, copy);
    setItems(next, 0);
    setAdded(copy.id);
  };
  useEffect(() => {
    if (!added) return;
    const t = window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-field="line:${added}:title"]`);
      if (el) { el.scrollIntoView({ block: "nearest", behavior: "smooth" }); (el as HTMLInputElement).focus({ preventScroll: true }); (el as HTMLInputElement).select(); flashField(el); }
      setAdded(null);
    }, 30);
    return () => window.clearTimeout(t);
  }, [added]);

  return (
    <>
      <ul className="space-y-2.5">
        {inv.items.map((it, i) => (
          <li key={it.id} className="space-y-2 rounded-xl bg-app p-3">
            <div className="flex items-center gap-1.5 max-md:flex-wrap">
              <span className="min-w-0 flex-1 max-md:basis-full">
                <span className="mb-1 block text-xs font-medium text-muted">Line {i + 1}</span>
                <GrowBox dataField={`line:${it.id}:title`} value={it.title} onChange={(v) => edit(it.id, { title: v })} placeholder="What did you do?" ariaLabel="What you did"
                  maxLength={INVOICE_LIMITS.title} multiline
                  className={cx(field, "w-full font-semibold placeholder:font-normal")} />
              
                {extras.length > 0 && <span className="mt-1.5 flex flex-wrap gap-1.5">
                  {extras.map((x) => (
                    <input key={x.id} value={it.extra?.[x.id] ?? ""} maxLength={COLUMN_LIMITS.value} data-field={`line:${it.id}:extra:${x.id}`} aria-label={x.name || "Column"} placeholder={x.name || "Column"}
                      onChange={(e) => edit(it.id, { extra: { ...it.extra, [x.id]: e.target.value } })} className={cx(field, "min-w-0 flex-1 basis-28 py-2 text-xs")} />
                  ))}
                </span>}
              </span>
              <span className="flex shrink-0 self-end pb-1.5 max-md:ml-auto max-md:pb-0">
                <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="grid place-items-center rounded-md p-1 max-md:h-11 max-md:w-11 text-muted hover:bg-subtle hover:text-ink disabled:opacity-25"><ArrowUp size={14} /></button>
                <button type="button" aria-label="Move down" disabled={i === inv.items.length - 1} onClick={() => move(i, 1)} className="grid place-items-center rounded-md p-1 max-md:h-11 max-md:w-11 text-muted hover:bg-subtle hover:text-ink disabled:opacity-25"><ArrowDown size={14} /></button>
                <button type="button" aria-label="Duplicate line" title={atCap ? `Up to ${INVOICE_LIMITS.items} lines` : "Duplicate"} disabled={atCap} onClick={() => duplicate(i)} className="grid place-items-center rounded-md p-1 max-md:h-11 max-md:w-11 text-muted hover:bg-subtle hover:text-ink disabled:opacity-25"><Copy size={14} /></button>
                <button type="button" aria-label="Remove line" onClick={() => setItems(inv.items.filter((x) => x.id !== it.id), 0)} className="grid place-items-center rounded-md p-1 max-md:h-11 max-md:w-11 text-muted hover:bg-subtle hover:text-danger"><Trash2 size={14} /></button>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
              {showQty && <>
              <NumField dataField={`line:${it.id}:qty`} value={it.qty} max={INVOICE_LIMITS.qty} onValue={(n) => edit(it.id, { qty: n })} ariaLabel="How many" placeholder="1" belowZero="Quantity can’t be below 0."
                  onBlurValue={(n) => { if (n <= 0) edit(it.id, { qty: 1 }); }}
                  className={cx(field, "w-20 shrink-0 text-center")} />
                <span className="text-[13px] text-muted">×</span>
              </>}
              <span data-field={`line:${it.id}:price`} className="flex min-w-[120px] flex-1 items-center rounded-[11px] border border-line bg-surface px-3 py-2.5 text-[13px] focus-within:border-ink">
                <span className="mr-1 text-muted">{sym}</span>
                <NumField value={it.price} max={INVOICE_LIMITS.total} onValue={(n) => edit(it.id, { price: n })} ariaLabel="Price" placeholder="0" belowZero="Price can’t be below 0."
                  className="min-w-0 flex-1 bg-transparent outline-none" />
              </span>
              <span className="text-[13px] text-muted">=</span>
              <span className="ml-auto min-w-0 break-all text-right font-display text-sm font-bold">{money(inv.currency, it.qty * it.price)}</span>
            </div>
          </li>
        ))}
      </ul>
      {tooBig && <p role="alert" className="rounded-xl bg-[#FEE4E2] px-3 py-2.5 text-xs font-medium text-danger">One invoice can hold up to {fmtWhole(INVOICE_LIMITS.total)}. That number is too big, so it was not used.</p>}
      {atCap ? (
        <p className="rounded-xl bg-app px-3 py-3 text-center text-xs text-muted">An invoice can have up to {INVOICE_LIMITS.items} lines (about two pages). Make a second invoice for the rest.</p>
      ) : (
        <button type="button" onClick={() => setItems([...inv.items, { id: newId(), title: "", qty: 1, price: 0 }], 0)}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line py-2.5 text-[13px] font-semibold hover:bg-app">
          <Plus size={15} /> Add a line{inv.items.length >= INVOICE_LIMITS.items - 10 && <span className="font-normal text-muted"> · {inv.items.length} of {INVOICE_LIMITS.items}</span>}
        </button>
      )}

      <div className="space-y-3 pt-1">
        <Switch title="Take something off" sub={discountOn ? (byPercent ? "Discount, as a percentage" : "Discount, as an amount") : "Discount"} on={discountOn}
          onChange={(v) => { setDiscountOn(v); if (!v) patch({ discount: 0, discount_percent: 0 }, 0); }}>
          {discountOn && <div className="space-y-2">
            <div role="group" aria-label="Discount type" className="inline-flex rounded-full bg-subtle p-0.5 text-xs font-semibold">
              {([["amount", sym], ["percent", "%"]] as const).map(([k, l]) => (
                <button key={k} type="button" aria-pressed={(k === "percent") === byPercent} onClick={() => switchDiscount(k === "percent")}
                  className={cx("min-w-11 rounded-full px-3 py-1.5", (k === "percent") === byPercent ? "bg-ink text-white" : "text-muted")}>{l}</button>
              ))}
            </div>
            <span className="flex items-center rounded-[11px] border border-line bg-surface px-3 py-2 text-[13px] focus-within:border-ink">
              {!byPercent && <span className="mr-1 text-muted">{sym}</span>}
              {byPercent
                ? <NumField key="pct" autoFocus value={inv.discount_percent ?? 0} max={100} onValue={(n) => { if (n > 100) return false; patch({ discount_percent: n, discount: 0 }); }} ariaLabel="Discount percent" className="min-w-0 flex-1 bg-transparent outline-none" />
                : <NumField key="amt" autoFocus value={inv.discount} max={subtotal} tooBig="A discount can't be more than the subtotal." onValue={(n) => { if (n > subtotal) return false; patch({ discount: n, discount_percent: 0 }); }} ariaLabel="Discount" className="min-w-0 flex-1 bg-transparent outline-none" />}
              {byPercent && <span className="ml-1 text-muted">%</span>}
            </span>
          </div>}
        </Switch>
        <Switch title="Add tax or VAT" sub="A percentage on top" on={taxOn}
          onChange={(v) => { setTaxOn(v); patch({ tax_percent: v ? (({ NGN: 7.5, KES: 16 } as Record<string, number>)[inv.currency] ?? 15) : 0 }, 0); }}>
          {taxOn && <span className="flex items-center rounded-[11px] border border-line bg-surface px-3 py-2 text-[13px] focus-within:border-ink">
            <NumField value={inv.tax_percent} max={100} onValue={(n) => { if (n > 100) return false; patch({ tax_percent: n }); }} ariaLabel="Tax percent" className="min-w-0 flex-1 bg-transparent outline-none" />
            <span className="ml-1 text-muted">%</span>
          </span>}
        </Switch>
        <Switch title="Ask for a deposit first" sub={inv.deposit_percent > 0 ? `${({ 25: "A quarter", 50: "Half", 75: "Three quarters" } as Record<number, string>)[round2(inv.deposit_percent)] ?? `${round2(inv.deposit_percent)}%`} now: ${money(inv.currency, deposit)}` : "Some now, the rest later"} on={inv.deposit_percent > 0}
          onChange={(v) => patch({ deposit_percent: v ? 50 : 0 }, 0)}>
          {inv.deposit_percent > 0 && <div className="flex gap-1.5">
            {[25, 50, 75].map((p) => <button key={p} type="button" onClick={() => patch({ deposit_percent: p }, 0)}
              className={cx("hit rounded-full px-3.5 py-2.5 text-xs font-semibold sm:px-3 sm:py-1.5", inv.deposit_percent === p ? "bg-ink text-white" : "border border-line bg-surface hover:bg-subtle")}>{p}%</button>)}
          </div>}
        </Switch>
      </div>

      <div className="flex items-center rounded-xl bg-ink px-3.5 py-3 text-white">
        <span className="text-[13px] font-semibold">Total</span>
        <span className="ml-auto min-w-0 break-all text-right font-display text-[22px] font-bold">{money(inv.currency, total)}</span>
      </div>
    </>
  );
}

function Switch({ title, sub, on, onChange, children }: { title: string; sub: string; on: boolean; onChange: (v: boolean) => void; children?: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2.5">
        <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold">{title}</span><span className="block text-xs text-muted">{sub}</span></span>
        <Toggle on={on} onChange={onChange} label={title} />
      </div>
      {children}
    </div>
  );
}

// ───────────────────────── 3 · how to pay
const PAY_HINTS: Record<PayKind, string> = {
  bank: "Account number at a bank", mobile_money: "MTN, Telecel, M-Pesa and more", cash: "Pay on the day, nothing to add",
  link: "Paystack, Flutterwave or any web link", other: "Anything else",
};

function PayStep({ inv, patch, pay, setPay, focus, home }: { home: Currency; inv: Edit; patch: (p: Partial<Edit>, ms?: number) => void; pay: PayMethod[]; setPay: (p: PayMethod[]) => void; focus?: { key: string; n: number } | null }) {
  const [open, setOpen] = useState<string | null>(null);
  // tapping a way to pay on the invoice opens its details
  useEffect(() => { if (focus?.key.startsWith("pay:")) setOpen(focus.key.slice(4)); }, [focus]);

  const atPayCap = pay.length >= INVOICE_LIMITS.payMethods;
  const [menu, setMenu] = useState(false);
  const menuBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const away = (e: MouseEvent) => { if (!menuBox.current?.contains(e.target as Node)) setMenu(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); };
    document.addEventListener("mousedown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [menu]);
  const add = (kind: PayKind) => {
    if (atPayCap) return;
    const k = PAY_KINDS.find((x) => x.value === kind)!;
    const m: PayMethod = { id: newId(), kind, label: kind === "other" ? "" : k.label, details: "" };
    setPay([...pay, m]);
    patch({ pay_ids: [...inv.pay_ids, m.id] }, 0);
    if (kind !== "cash") setOpen(m.id);
  };
  const edit = (id: string, p: Partial<PayMethod>) => setPay(pay.map((m) => (m.id === id ? { ...m, ...p } : m)));
  const remove = (id: string) => { setPay(pay.filter((m) => m.id !== id)); patch({ pay_ids: inv.pay_ids.filter((x) => x !== id) }, 0); };
  const toggle = (id: string, on: boolean) => patch({ pay_ids: on ? [...inv.pay_ids, id] : inv.pay_ids.filter((x) => x !== id) }, 0);

  return (
    <>
      <div>
        <p className="text-[13px] font-semibold">Ways to pay you</p>
        <p className="text-xs text-muted">Add as many as you like. Switch on the ones for this invoice.</p>
      </div>
      <ul className="space-y-2">
        {pay.map((m) => {
          const on = inv.pay_ids.includes(m.id);
          const Icon = KIND_ICON[m.kind];
          return (
            <li key={m.id} className={cx("rounded-xl p-3", on ? "border border-line bg-surface" : "bg-app")}>
              <div className="flex items-center gap-2.5">
                <span className={cx("grid h-8 w-8 shrink-0 place-items-center rounded-[9px]", on ? "bg-accent-soft text-accent" : "bg-subtle text-muted")}><Icon size={16} /></span>
                <button type="button" onClick={() => setOpen(open === m.id ? null : m.id)} className="min-w-0 flex-1 text-left">
                  <span className={cx("block truncate text-[13px] font-semibold", !on && "text-muted")}>{m.label || "Untitled"}</span>
                  <span className="block truncate text-xs text-muted">{[m.details, m.holder].filter(Boolean).join(" · ") || (m.kind === "cash" ? "Nothing to add" : "Tap to add the details")}</span>
                </button>
                <Toggle on={on} onChange={(v) => toggle(m.id, v)} label={`Show ${m.label} on this invoice`} />
              </div>
              {open === m.id && (
                <div className="mt-3 space-y-2">
                  {m.kind !== "cash" && (<>
                  {m.kind === "mobile_money" || m.kind === "bank"
                    ? <ProviderPicker kind={m.kind} home={countryFor(home)} className={input}
                        value={m.label === PAY_KINDS.find((k) => k.value === m.kind)?.label ? "" : m.label}
                        onChange={(name) => edit(m.id, { label: name.slice(0, INVOICE_LIMITS.payLabel) || PAY_KINDS.find((k) => k.value === m.kind)!.label })} />
                    : <input value={m.label} maxLength={INVOICE_LIMITS.payLabel} onChange={(e) => edit(m.id, { label: e.target.value })} placeholder="Name, e.g. Paystack" aria-label="Name" className={input} />}
                  <GrowBox dataField={`pay:${m.id}`} value={m.details} onChange={(v) => edit(m.id, { details: v })} ariaLabel={m.kind === "bank" ? "Account number" : m.kind === "mobile_money" ? "Number" : "Details"} maxLength={INVOICE_LIMITS.payDetails} multiline minRows={1}
                    placeholder={PAY_KINDS.find((k) => k.value === m.kind)?.example || "Details your client needs"} className={input} />
                  </>)}
                  {(m.kind === "mobile_money" || m.kind === "bank") && (
                    <input value={m.holder ?? ""} maxLength={INVOICE_LIMITS.payHolder} onChange={(e) => edit(m.id, { holder: e.target.value })}
                      placeholder="Account name, e.g. Zuri Bloom" aria-label="Account name" className={input} />
                  )}
                  {m.kind === "bank" && (m.branch !== undefined || branchWanted(m.label, countryFor(home))
                    ? <input value={m.branch ?? ""} maxLength={INVOICE_LIMITS.payHolder} onChange={(e) => edit(m.id, { branch: e.target.value })}
                        placeholder="Branch (optional), e.g. Westlands" aria-label="Branch" className={input} />
                    : <button type="button" onClick={() => edit(m.id, { branch: "" })} className="self-start py-0.5 text-xs font-semibold text-accent hover:underline">+ Add a branch (optional)</button>)}
                  <div className="flex items-center">
                    <button type="button" onClick={() => remove(m.id)} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-danger hover:bg-[#FEE4E2] md:min-h-0"><Trash2 size={13} /> Remove</button>
                    <button type="button" onClick={() => setOpen(null)} className="ml-auto inline-flex min-h-11 items-center rounded-lg bg-subtle px-3 py-1.5 text-xs font-semibold md:min-h-0">Done</button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {atPayCap ? (
        <p className="rounded-xl bg-app px-3 py-3 text-center text-xs text-muted">You can save up to {INVOICE_LIMITS.payMethods} ways to pay. Remove one to add another.</p>
      ) : (<>
      {/* Figma F5 / F5d: the button opens a menu, so people choose what to add instead of getting a guess */}
      <div ref={menuBox} className="relative">
        <button type="button" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((v) => !v)}
          className={cx("flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed py-2.5 text-[13px] font-semibold hover:bg-app", menu ? "border-accent" : "border-line")}>
          <Plus size={15} /> Add a way to pay
        </button>
        {menu && (
          <ul role="menu" ref={revealOnOpen} className="scroll-mb-5 absolute inset-x-0 top-full z-30 mt-1.5 rounded-2xl border border-line bg-surface py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.12)]">
            {PAY_KINDS.map((k) => (
              <li key={k.value} role="none">
                <button type="button" role="menuitem" onClick={() => { setMenu(false); add(k.value); }} className="block w-full px-3.5 py-2 text-left hover:bg-app">
                  <span className="block text-[13px] font-semibold">{k.label}</span>
                  <span className="block text-xs text-muted">{PAY_HINTS[k.value]}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      </>)}
      <label className="block pt-1"><span className={label}>Note at the bottom</span>
        <GrowBox dataField="note" value={inv.note} onChange={(v) => patch({ note: v })} maxLength={INVOICE_LIMITS.note} multiline minRows={2} placeholder="Thank you! Please use the invoice number as the reference."
          className={input} /></label>
    </>
  );
}

// ───────────────────────── 4 · how it looks
/** "Save as template" (Figma F26): keeps this invoice's whole look so the next invoice starts filled in. */
function SaveTemplateWindow({ look, twin, demo, onClose, onSaved }: { look: InvoiceLook; /** a template this look already matches */ twin: string | null; demo?: boolean; onClose: () => void; onSaved: (name: string, updated?: boolean) => void }) {
  const [name, setName] = useState("");
  const [makeDefault, setMakeDefault] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // when the name is taken, or the plan keeps only so many, the templates this one could update instead
  const [replace, setReplace] = useState<{ id: string; name: string }[]>([]);
  const save = async (replaceId?: string) => {
    if (!replaceId && !name.trim()) { setErr("Give the template a name."); return; }
    setBusy(true); setErr(""); setReplace([]);
    if (demo) { if (!replaceId && /^(photo shoot|wedding quotes)$/i.test(name.trim())) { setErr("You already have a template with that name. Update it, or pick another name."); setReplace([{ id: "d1", name: name.trim() }]); setBusy(false); return; } onSaved(name.trim()); return; }
    const r = await saveTemplate(name, look, makeDefault, replaceId);
    if (r.ok) onSaved(r.name, r.updated); else { setErr(r.error); setReplace(r.replace ?? []); setBusy(false); }
  };
  const kept: [string, string][] = [
    ["Your words", "“Quote” for “Invoice”, “Hours” for “Qty”"],
    ["Your columns", "Which show, and your own extra columns"],
    ["The line under your name", "For example “Photographer · Accra”"],
    ["The look", "Band or Side panel, Clean, Bold or Classic"],
    ["Your colour, font and logo", "Just as you set them, so nothing needs redoing"],
  ];
  return (
    <Dialog open onClose={onClose} width={560} title="Save as template" sub="Next time, pick it and your invoice is already filled in.">
      {twin && (
        <div role="status" className="rounded-xl bg-[#FFF4D6] px-3.5 py-3 text-[#7A5A00]">
          <p className="text-[13px] font-semibold">This looks the same as {twin}</p>
          <p className="text-[12.5px]">Change something first, like the colour, a word or a column, so the new template is worth keeping. You can still save it as it is.</p>
        </div>
      )}
      <label className="flex flex-col gap-1.5 text-[13px] font-semibold">Template name
        <input value={name} onChange={(e) => { setName(e.target.value); setErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void save(); } }} maxLength={40} autoFocus placeholder="Photo shoot" aria-invalid={!!err}
          className={cx("min-h-11 rounded-[11px] border px-3.5 text-base font-normal outline-none focus:border-ink sm:text-sm", err ? "border-2 border-danger" : "border-[#d5d7da]")} />
        <span className="text-xs font-normal text-muted">Only you see this name. You pick it when you start a new invoice.</span>
      </label>
      <div className="flex flex-col gap-3 rounded-[14px] bg-app px-4 py-3.5">
        <p className="text-[13px] font-semibold">What happens when you save</p>
        {kept.map(([a, b]) => (
          <p key={a} className="flex items-start gap-2.5"><span className="mt-px grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-ok-soft text-[11px] font-bold text-ok-ink" aria-hidden>✓</span>
            <span><span className="block text-[13px] font-semibold">{a}</span><span className="block text-[12.5px] text-muted">{b}</span></span></p>
        ))}
        <hr className="border-line" />
        <p className="flex items-start gap-2.5"><span className="mt-px grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border border-[#d5d7da] bg-surface text-[11px] font-bold text-muted" aria-hidden>i</span>
          <span><span className="block text-[13px] font-semibold">Not part of a template</span><span className="block text-[12.5px] text-muted">Clients and ways to pay are remembered on your account for every invoice. Items, amounts and dates are new each time.</span></span></p>
      </div>
      <label className="flex items-center gap-2.5 text-[13.5px]"><input type="checkbox" checked={makeDefault} onChange={(e) => setMakeDefault(e.target.checked)} className="h-[18px] w-[18px] accent-ink" />Start new invoices with this template</label>
      {err && <p role="alert" className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-[13px] text-danger">{err}</p>}
      {replace.length > 0 && (
        <div className="flex flex-col gap-2">
          {replace.map((t) => (
            <button key={t.id} type="button" onClick={() => save(t.id)} disabled={busy} className="min-h-11 rounded-[11px] border border-ink px-[18px] text-left text-sm font-semibold hover:bg-app disabled:opacity-70">Update “{t.name}” with this look<span className="block text-xs font-normal text-muted">It keeps its name and does not count as a new template.</span></button>
          ))}
        </div>
      )}
      <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
        <button type="button" onClick={onClose} className="min-h-11 rounded-[11px] border border-line px-[18px] text-sm font-semibold hover:bg-app">Cancel</button>
        <button type="button" onClick={() => save()} disabled={busy} className="min-h-11 rounded-[11px] bg-accent px-[18px] text-sm font-semibold text-white hover:brightness-95 disabled:opacity-70">{busy ? "Saving…" : "Save template"}</button>
      </div>
    </Dialog>
  );
}

function LookStep({ look, setLook, tagline, setTagline, avatar, demo, track, canHideCredit }: {
  canHideCredit: boolean;
  look: InvoiceLook; setLook: (l: InvoiceLook, ms?: number) => void; tagline: string; setTagline: (v: string) => void; avatar: string | null; demo?: boolean;
  track: <T extends { ok: boolean; error?: string }>(p: Promise<T>) => Promise<T>;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<InvoiceLook>, ms = 250) => setLook({ ...look, ...p }, ms);
  const [cropDialog, crop] = useCrop();
  const upload = async (picked: File) => {
    const f = await crop(picked, { shape: "square", shapes: ["square", "wide"], title: "Crop your logo", max: 800 });
    if (!f || demo) return;
    const fd = new FormData();
    fd.append("file", f);
    setBusy(true);
    const r = await track(uploadInvoiceLogo(fd));
    setBusy(false);
    if (r.ok && "url" in r) set({ logo: r.url }, 0);
  };
  const thumbBand: Record<InvoiceLook["template"], string> = { clean: "#FFFFFF", bold: look.colour, classic: "#14130F" };

  return (
    <>
      {cropDialog}
      <div>
        <span className={label}>Template</span>
        <div className="grid grid-cols-2 gap-2.5">
          {LAYOUTS.map((ly) => (
            <button key={ly.value} type="button" onClick={() => set({ layout: ly.value })} className="text-center">
              <span className={cx("flex h-[68px] overflow-hidden rounded-[10px] bg-white", ly.value === "band" ? "flex-col" : "flex-row", look.layout === ly.value ? "ring-2 ring-accent" : "ring-1 ring-line")}>
                <span className="block" style={{ background: thumbBand[look.template], ...(ly.value === "band" ? { height: 18, borderTop: look.template === "clean" ? `3px solid ${look.colour}` : undefined } : { width: "34%", borderRight: look.template === "clean" ? `3px solid ${look.colour}` : undefined }) }} />
                <span className="block flex-1 space-y-1.5 p-2.5">{[60, 45, 32].map((w) => <i key={w} className="block h-1 rounded bg-line" style={{ width: `${w}%` }} />)}</span>
              </span>
              <span className={cx("mt-1.5 block text-xs", look.layout === ly.value ? "font-semibold" : "text-muted")}>{ly.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className={label}>Look</span>
        <div className="grid grid-cols-3 gap-2.5">
          {TEMPLATES.map((tp) => (
            <button key={tp.value} type="button" onClick={() => set({ template: tp.value })} className="text-center">
              <span className={cx("block h-[68px] overflow-hidden rounded-[10px] bg-white", look.template === tp.value ? "ring-2 ring-accent" : "ring-1 ring-line")}>
                <span className="block" style={{ background: thumbBand[tp.value], height: tp.value === "clean" ? 6 : 18, borderTop: tp.value === "clean" ? `3px solid ${look.colour}` : undefined }} />
                <span className="block space-y-1.5 p-2.5">{[60, 45, 32].map((w) => <i key={w} className="block h-1 rounded bg-line" style={{ width: `${w}%` }} />)}</span>
              </span>
              <span className={cx("mt-1.5 block text-xs", look.template === tp.value ? "font-semibold" : "text-muted")}>{tp.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className={label}>Columns</span>
        <p className="-mt-1 mb-2 text-xs text-muted">Description and Amount always stay. Switch off the ones you do not need, or add your own, like a date or a unit.</p>
        <div className="space-y-2">
          {([["qty", "Quantity"], ["price", "Price each"]] as const).map(([k, l]) => (
            <div key={k} className="flex items-center justify-between gap-3 rounded-[11px] border border-line bg-surface px-3 py-2.5">
              <span className="text-[13px] font-medium">{l}</span>
              <Toggle on={showsColumn(look, k)} onChange={(v) => set({ columns: { ...look.columns, [k]: v } }, 0)} label={`Show ${l}`} />
            </div>
          ))}
          {(look.columns?.extras ?? []).map((x) => (
            <div key={x.id} className="flex items-center gap-2">
              <input value={x.name} maxLength={COLUMN_LIMITS.name} placeholder="Column name" aria-label="Column name" data-field={`column:${x.id}`}
                onChange={(e) => set({ columns: { ...look.columns, extras: (look.columns?.extras ?? []).map((y) => (y.id === x.id ? { ...y, name: e.target.value } : y)) } })}
                className={cx(input, "flex-1")} />
              <button type="button" aria-label={`Remove ${x.name || "column"}`} onClick={() => set({ columns: { ...look.columns, extras: (look.columns?.extras ?? []).filter((y) => y.id !== x.id) } }, 0)}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-danger"><Trash2 size={15} /></button>
            </div>
          ))}
          {(look.columns?.extras ?? []).length < COLUMN_LIMITS.extras
            ? <button type="button" onClick={() => set({ columns: { ...look.columns, extras: [...(look.columns?.extras ?? []), { id: newId(), name: "" }] } }, 0)}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line py-2.5 text-[13px] font-semibold hover:bg-app"><Plus size={15} /> Add a column</button>
            : <p className="text-center text-xs text-muted">Up to {COLUMN_LIMITS.extras} extra columns.</p>}
        </div>
      </div>

      <div>
        <span className={label}>Words on the invoice</span>
        <p className="-mt-1 mb-2 text-xs text-muted">Change any word to suit you, like “Quote” for “Invoice” or “Hours” for “Qty”. Clear a box to go back to the usual word.</p>
        <div className="grid grid-cols-2 gap-2">
          {LABELS.map((l) => (
            <label key={l.key} className="block min-w-0">
              <span className="mb-1 block truncate text-[11px] font-medium text-muted">{l.label}</span>
              <input value={look.labels?.[l.key] ?? ""} maxLength={LABEL_MAX} placeholder={l.fallback} aria-label={l.label} data-field={`label:${l.key}`}
                onChange={(e) => { const labels = { ...look.labels, [l.key]: e.target.value }; if (!e.target.value) delete labels[l.key]; set({ labels: Object.keys(labels).length ? labels : undefined }); }}
                className={input} />
            </label>
          ))}
        </div>
      </div>

      <label className="block">
        <span className={label}>Under your name</span>
        <input value={tagline} onChange={(e) => setTagline(e.target.value)} maxLength={80} placeholder="Photographer · Accra" className={input} />
      </label>

      <div>
        <span className={label}>Your logo</span>
        <div className="flex items-center gap-3">
          <span className="grid h-[52px] w-[52px] shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-line bg-app text-muted">
            { }
            {look.logo || avatar ? <img src={look.logo || avatar!} alt="" className="h-full w-full object-cover" /> : <ImageIcon size={20} />}
          </span>
          <span className="space-y-1">
            <span className="flex gap-1.5">
              <button type="button" onClick={() => file.current?.click()} disabled={busy} className="inline-flex items-center gap-1.5 rounded-[10px] border border-line px-3 py-2 text-xs font-semibold hover:bg-subtle disabled:opacity-60">
                {busy && <Loader2 size={13} className="animate-spin" />} Upload a logo
              </button>
              {look.logo && <button type="button" onClick={() => set({ logo: "" }, 0)} className="rounded-[10px] px-2.5 py-2 text-xs font-semibold text-muted hover:text-ink">Remove</button>}
            </span>
            <span className="block text-xs text-muted">{look.logo ? "Shown at the top of every invoice." : "Or we use your page picture."}</span>
          </span>
          <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
        </div>
      </div>

      <div>
        <span className={label}>Colour</span>
        <div className="flex flex-wrap gap-2">
          {LOOK_COLOURS.map((c) => (
            <button key={c} type="button" aria-label={`Colour ${c}`} onClick={() => set({ colour: c })}
              className={cx("grid h-8 w-8 place-items-center rounded-full", look.colour === c && "ring-2 ring-ink ring-offset-2")} style={{ background: c }}>
              {look.colour === c && <Check size={14} className="text-white" strokeWidth={3} />}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className={label}>Font</span>
        <div className="grid grid-cols-3 gap-2">
          {LOOK_FONTS.map((f) => (
            <button key={f} type="button" onClick={() => set({ font: f })} style={{ fontFamily: FONTS[f].stack }}
              className={cx("truncate rounded-[10px] px-2 py-2 text-xs font-semibold", look.font === f ? "bg-ink text-white" : "border border-line hover:bg-subtle")}>
              {FONTS[f].label.replace(" Display", "")}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2.5"><span className="flex-1 text-[13px] font-semibold">Show a PAID stamp once it is paid</span><Toggle on={look.stamp} onChange={(v) => set({ stamp: v }, 0)} label="Show a paid stamp" /></div>
        <div className="flex items-center gap-2.5"><span className="flex-1 text-[13px] font-semibold">Let them download a PDF</span><Toggle on={look.pdf} onChange={(v) => set({ pdf: v }, 0)} label="Let them download a PDF" /></div>
        {canHideCredit
          ? <div className="flex items-center gap-2.5"><span className="flex-1"><span className="block text-[13px] font-semibold">Show “Made with Rink” at the bottom</span><span className="block text-xs font-normal text-muted">A small link to Rink, also in the PDF.</span></span><Toggle on={look.credit !== false} onChange={(v) => set({ credit: v ? undefined : false }, 0)} label="Show Made with Rink" /></div>
          : <div className="flex items-center gap-2.5"><span className="flex-1"><span className="block text-[13px] font-semibold">Show “Made with Rink” at the bottom</span><span className="block text-xs font-normal text-muted">A small link to Rink, also in the PDF. Hiding it comes with Starter and Pro.</span></span>
              <LockTrigger lock="footer" className="hit inline-flex h-8 items-center gap-1.5 rounded-full bg-subtle px-3 text-xs font-semibold text-muted hover:text-ink"><Lock size={12} aria-hidden /> Starter</LockTrigger></div>}
      </div>
      <p className="text-xs text-muted">This look is kept for this invoice. Save it as a template to use it again.</p>
    </>
  );
}

function Avatar({ name, size = 34 }: { name: string; size?: number }) {
  return <ClientDot name={name} size={size} />;
}

/** A date that reads "18 Nov 2026" (Figma F3) and opens the calendar when tapped. */
function DateBox({ value, min, onChange }: { value: string; min?: string; onChange: (v: string) => void }) {
  return (
    <span className={cx(input, "relative flex items-center focus-within:border-ink focus-within:ring-2 focus-within:ring-ink/15")}>
      <span className={value ? "" : "text-muted"}>{value ? niceDate(value) : "No date"}</span>
      {/* typed dates count only when they are real: from the year 2000 to 2100, and not before \`min\` */}
      <input type="date" value={value} min={min ?? "2000-01-01"} max="2100-12-31"
        onChange={(e) => { const v = e.target.value; if (!v || (v >= (min ?? "2000-01-01") && v <= "2100-12-31")) onChange(v); }}
        onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* older browsers open it themselves */ } }}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
    </span>
  );
}
