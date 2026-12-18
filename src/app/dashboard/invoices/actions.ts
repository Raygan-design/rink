"use server";

import { plainError } from "@/lib/failed";
import { CLIENT_REMINDER_EMAILS } from "@/lib/reminders";
import { sniffImage, EXT_OF } from "@/lib/image-bytes";
import { trackServer } from "@/lib/posthog-server";
import { viewerTimeZone } from "@/lib/stats-load";
import { todayIn } from "@/lib/range";
import { PLAN_NAME, planLimitMessage } from "@/lib/plan-limits";
import { createBlockedMessage, planNow, plansEnforced, sendBlockedMessage } from "@/lib/plan-switch-server";
import { AMOUNTS_CANCELLED, amountsLocked, SEND_NEEDS_PLAN, SENT_STAYS, TEMPLATE_FULL, UNSEND_GONE } from "@/lib/invoice-copy";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { CURRENCY_LIST, type Currency } from "@/lib/currency";
import { homeCurrency } from "@/lib/home-currency";
import {
  addDays, cleanBilling, cleanItems, cleanLook, cleanPay, INVOICE_LIMITS, isStandardNumber, missingTables, negativeItemProblem, nextNumber, numberForClient, overTotalLimit, paidSoFar, PAID_BY,
  money, round2, shapeInvoice, startingLook, TEMPLATE_NAME_MAX, totals, type Billing, type InvoiceLook, type ClientRow, type InvoiceItem, type InvoiceStatus, type PaidBy,
} from "@/lib/invoices";
import { withDone } from "@/lib/done";
import { isPrivateSlug, privateSlug } from "@/lib/invoice-link";
import { readAllRows } from "@/lib/page-all";
import { requirePage } from "@/lib/session";
import { randomSlug } from "@/lib/utils";

// A "use server" file may only export async functions. Constants live in src/lib/invoices.ts.

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };
type Supa = Awaited<ReturnType<typeof requirePage>>["supabase"];

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
const touch = () => revalidatePath("/dashboard/invoices", "layout");
const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** A date that really exists (2026-02-31 does not), so the database never sees one it would refuse. */
const realDate = (s: string) => DATE.test(s) && !Number.isNaN(Date.parse(`${s}T12:00:00Z`)) && new Date(`${s}T12:00:00Z`).toISOString().slice(0, 10) === s;
/** A client's email and phone, checked in plain words. Both may be left empty. */
function contactProblem(email: string, phone: string): string | null {
  if (email && !/^[^\s@]+@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(email)) return "Check their email. It should look like name@gmail.com.";
  const digits = phone.replace(/\(0\)/g, "").replace(/\D/g, "");
  if (phone && (digits.length < 7 || digits.length > 15 || /[^\d\s+()\-.]/.test(phone))) return "Check their phone number. Use numbers only, like 024 123 4567.";
  return null;
}

const CANCEL_WITH_PAYMENTS = "This invoice has payments. Refund or remove them first.";

function friendly(message: string) {
  const planMsg = planLimitMessage(message);
  if (planMsg) return planMsg;
  if (missingTables(message)) return "Invoices aren’t available right now. This is on our side, not yours. Try again in a little while.";
  if (message.includes("rate_limit:invoices")) return "You’re making invoices very quickly. Please wait a little and try again.";
  if (message.includes("invoices_owner_number_key")) return "You already have an invoice with that number.";
  if (message.includes("overpay:invoice")) return "That is more than is still owed on this invoice. Refresh the page and check the amount.";
  if (message.includes("cancel_with_payments")) return CANCEL_WITH_PAYMENTS;
  if (message.includes("sent_invoice:locked")) return SENT_STAYS;
  if (message.includes("plan_feature:send")) return SEND_NEEDS_PLAN;
  if (message.includes("payment_on_cancelled")) return "This invoice was cancelled. Open it again first.";
  return plainError(message);
}

/** A sent invoice becomes paid when the money recorded reaches the total, and goes back if it drops. */
async function settle(supabase: Supa, id: string) {
  const { data } = await supabase.from("invoices").select("*, payments:invoice_payments(amount,paid_on)").eq("id", id).maybeSingle();
  if (!data) return;
  const inv = shapeInvoice(data);
  if (inv.status === "cancelled") return;
  const total = totals(inv).total;
  const paid = paidSoFar(inv);
  const now = new Date().toISOString();
  if (total > 0 && paid >= total) {
    if (inv.status !== "paid") {
      const last = inv.payments?.[0]?.paid_on;
      await supabase.from("invoices").update({ status: "paid", paid_at: last ? `${last}T12:00:00Z` : now, sent_at: inv.sent_at ?? now }).eq("id", id);
    }
  } else if (inv.status === "paid") {
    await supabase.from("invoices").update({ status: "sent", paid_at: null }).eq("id", id);
  } else if (inv.status === "draft" && paid > 0) {
    // money came in before it was sent, e.g. a deposit on the day
    await supabase.from("invoices").update({ status: "sent", sent_at: now }).eq("id", id);
  }
}

/** The number for a new invoice: carries on from the last one made for this client, or INV-0001 when there is no client yet. */
async function numberFor(supabase: Supa, ownerId: string, clientId: string | null, excludeId?: string, extra: { number: string; client_id: string | null }[] = []) {
  const { data: rows, error } = await supabase.from("invoices").select("id,number,client_id").eq("owner", ownerId).order("created_at", { ascending: false });
  if (error) return { error: error.message, number: "" };
  const all = [...(rows ?? []).map((r) => ({ id: String(r.id), number: String(r.number), client_id: (r.client_id as string | null) ?? null })), ...extra.map((e, i) => ({ id: `x${i}`, ...e }))];
  if (!clientId) return { error: null, number: nextNumber(all.map((r) => r.number)) };
  const { data: client } = await supabase.from("invoice_clients").select("name").eq("id", clientId).maybeSingle();
  return { error: null, number: numberForClient({ name: String(client?.name ?? "Client"), clientId, rows: all, excludeId }) };
}

async function ownClient(supabase: Supa, id: string | null | undefined) {
  if (!id) return null;
  const { data } = await supabase.from("invoice_clients").select("id").eq("id", id).maybeSingle();
  return data ? id : null;
}

// ───────────────────────── invoices
export interface TemplateChoice { id: string; name: string; summary: string; isDefault: boolean }
/** For the "Choose a template" window: which card starts selected, and the owner's saved templates. */
export async function invoiceStartOptions(): Promise<{ choice: string; templates: TemplateChoice[] }> {
  const { page } = await requirePage();
  const billing = cleanBilling(page.billing);
  const def = billing.templates.find((t) => t.isDefault);
  return {
    choice: def ? `t:${def.id}` : billing.look.layout,
    templates: billing.templates.map((t) => ({ id: t.id, name: t.name, isDefault: Boolean(t.isDefault), summary: templateSummary(t.look) })),
  };
}

function templateSummary(look: InvoiceLook): string {
  const words = Object.values(look.labels ?? {}).slice(0, 2).join(", ");
  return `${words ? `${words} · ` : ""}${look.layout === "side" ? "Side panel" : "Band"}, ${look.template[0].toUpperCase()}${look.template.slice(1)}`;
}

/** Makes a draft with your usual settings and opens it. Form fields: client_id (optional), layout ("band" or "side", optional: the template chosen in the window). */
export async function createInvoice(formData: FormData) {
  const { supabase, user, page } = await requirePage();
  // one key per click of "New invoice": a double click, or a retry, opens the invoice already made instead of making a second draft
  const rawKey = String(formData.get("idem") ?? "");
  let key: string | undefined = /^[A-Za-z0-9_-]{8,64}$/.test(rawKey) ? rawKey : undefined;
  const madeAlready = async () => {
    if (!key) return null;
    const { data } = await supabase.from("invoices").select("id,created_at").eq("owner", user.id).eq("create_key", key).maybeSingle();
    return data && Date.now() - new Date(String(data.created_at)).getTime() < 60_000 ? String(data.id) : null;
  };
  const dup = await madeAlready();
  if (dup) redirect(`/dashboard/invoices/${dup}/edit${formData.get("step") === "3" ? "?step=3" : ""}`);
  const blocked = await createBlockedMessage(supabase, user.id, "invoices");
  if (blocked) redirect(`/dashboard/invoices?error=${encodeURIComponent(blocked)}`);
  const billing = cleanBilling(page.billing);
  // "band", "side" or "t:<id>" (a saved template): the invoice gets its own copy of that look
  const look = startingLook(billing, String(formData.get("layout") ?? ""));
  const clientId = await ownClient(supabase, String(formData.get("client_id") ?? "") || null);
  const { data: rows, error: readErr } = await supabase.from("invoices").select("currency").eq("owner", user.id).order("created_at", { ascending: false }).limit(1);
  if (readErr) redirect(`/dashboard/invoices?error=${encodeURIComponent(friendly(readErr.message))}`);
  // the money you used last time; on a first invoice, the one saved on the page or your country's
  const currency = (rows?.[0]?.currency as Currency | undefined) ?? ((page.billing as Billing | undefined)?.currency ? billing.currency : await homeCurrency(user.id));
  const today = todayIn(await viewerTimeZone());
  let id: string | null = null;
  let lastError = "Couldn’t make the invoice.";
  const taken: { number: string; client_id: string | null }[] = [];
  for (let i = 0; i < 6 && !id; i++) {
    const made = await numberFor(supabase, user.id, clientId, undefined, taken);
    if (made.error) { lastError = friendly(made.error); break; }
    const row = {
      owner: user.id, client_id: clientId, number: made.number, slug: privateSlug(),
      currency, issue_date: today, due_date: addDays(today, billing.dueDays),
      items: [{ id: randomSlug(8), title: "", qty: 1, price: 0 }],
      pay_ids: billing.pay.map((m) => m.id),
    };
    let { data, error } = await supabase.from("invoices").insert({ ...row, look, ...(key ? { create_key: key } : {}) }).select("id").single();
    // an older database has no creation key yet (migration 0062): make the invoice without it
    if (error && key && /create_key/.test(error.message) && error.code !== "23505") { key = undefined; ({ data, error } = await supabase.from("invoices").insert({ ...row, look }).select("id").single()); }
    // an older database has no look column yet (migration 0025): make the invoice without it
    if (error && /look/.test(error.message)) ({ data, error } = await supabase.from("invoices").insert(row).select("id").single());
    // the same click arrived twice at once: the first one won, open that one
    if (error?.code === "23505" && /create_key/.test(error.message)) { const again = await madeAlready(); if (again) { id = again; break; } }
    if (data) { id = data.id as string; break; }
    lastError = friendly(error?.message ?? lastError);
    if (error?.code !== "23505") break;
    // that number turned out to be taken: count it and try the next one
    taken.push({ number: made.number, client_id: clientId });
  }
  if (!id) redirect(`/dashboard/invoices?error=${encodeURIComponent(lastError)}`);
  touch();
  trackServer(user.id, "invoice_created");
  // "Add it once" on the Invoices tip opens straight on How to pay
  redirect(`/dashboard/invoices/${id}/edit${formData.get("step") === "3" ? "?step=3" : ""}`);
}

export interface InvoicePatch {
  client_id?: string | null;
  number?: string;
  currency?: Currency;
  issue_date?: string;
  due_date?: string | null;
  items?: InvoiceItem[];
  discount?: number;
  discount_percent?: number;
  tax_percent?: number;
  deposit_percent?: number;
  note?: string;
  pay_ids?: string[];
  /** this invoice's own look: words, columns, colour, font, logo, layout, the line under the name */
  look?: InvoiceLook;
}

/** What the editor gets back: needsConfirm is set when the client may already have seen this invoice and the amounts are changing. */
export type SaveResult = { ok: true } | { ok: false; error: string; needsConfirm?: boolean; code?: "money_recorded" | "cancelled" };

const AMOUNT_KEYS = ["items", "currency", "discount", "discount_percent", "tax_percent", "deposit_percent"] as const;

/**
 * Saves a change to an invoice. When the amounts change on an invoice that was sent (or that the client has opened), the
 * editor must pass `confirmEdit: true` after the owner said "I understand the client will see the new amounts"; the change is
 * then written down (edited_at, edit_note) and the public invoice shows "Updated on <date>".
 */
export async function saveInvoice(id: string, patch: InvoicePatch, opts: { confirmEdit?: boolean } = {}): Promise<SaveResult> {
  const { supabase } = await requirePage();
  const update: Record<string, unknown> = {};
  // once an invoice has been sent, its client and its number stay: otherwise one slot could be sent, changed and sent again for ever
  // (only while paid plans are on; with limits off nothing is locked, like the database trigger)
  const sentRow = (patch.client_id !== undefined || patch.number !== undefined) && (await plansEnforced())
    ? (await supabase.from("invoices").select("sent_at, client_id, number, bill_to").eq("id", id).maybeSingle()).data as { sent_at: string | null; client_id: string | null; number: string; bill_to?: unknown } | null
    : null;
  if (patch.client_id !== undefined) update.client_id = await ownClient(supabase, patch.client_id);
  if (patch.number !== undefined) {
    const n = patch.number.trim().slice(0, INVOICE_LIMITS.number);
    if (!n) return fail("Give the invoice a number.");
    update.number = n;
  }
  if (sentRow?.sent_at) {
    if ("number" in update && update.number !== sentRow.number) return fail(SENT_STAYS);
    // one exception: a sent invoice that never had a client (and no copy of one) may be given one, once
    if ("client_id" in update && (update.client_id ?? null) !== (sentRow.client_id ?? null) && !(sentRow.client_id === null && !sentRow.bill_to && update.client_id)) return fail(SENT_STAYS);
  }
  if (patch.currency !== undefined) {
    if (!(CURRENCY_LIST as string[]).includes(patch.currency)) return fail("Pick a currency.");
    update.currency = patch.currency;
  }
  if (patch.issue_date !== undefined) {
    if (!realDate(patch.issue_date)) return fail("That date isn’t valid.");
    update.issue_date = patch.issue_date;
  }
  if (patch.due_date !== undefined) {
    if (patch.due_date !== null && !realDate(patch.due_date)) return fail("That due date isn’t valid.");
    update.due_date = patch.due_date;
  }
  if (patch.items !== undefined) {
    const negative = negativeItemProblem(patch.items);
    if (negative) return fail(negative);
    const items = cleanItems(patch.items);
    if (overTotalLimit(items)) return fail("That is more than one invoice can hold (999,999,999). Lower a price or a quantity.");
    update.items = items;
  }
  if (patch.discount !== undefined) update.discount = Math.min(INVOICE_LIMITS.total, Math.max(0, round2(patch.discount)));
  if (patch.discount_percent !== undefined) update.discount_percent = Math.min(100, Math.max(0, round2(patch.discount_percent)));
  if (patch.tax_percent !== undefined) update.tax_percent = Math.min(100, Math.max(0, round2(patch.tax_percent)));
  if (patch.deposit_percent !== undefined) update.deposit_percent = Math.min(100, Math.max(0, round2(patch.deposit_percent)));
  if (patch.note !== undefined) update.note = patch.note.slice(0, INVOICE_LIMITS.note);
  if (patch.pay_ids !== undefined) update.pay_ids = patch.pay_ids.map(String).slice(0, INVOICE_LIMITS.payMethods);
  if (patch.look !== undefined) update.look = cleanLook(patch.look);
  if (!Object.keys(update).length) return { ok: true };

  const touchesAmounts = AMOUNT_KEYS.some((k) => k in update);
  const touchesDates = "issue_date" in update || "due_date" in update;
  let editStamp: Record<string, unknown> = {};
  if (touchesAmounts || touchesDates) {
    const { data: cur } = await supabase.from("invoices").select("*, payments:invoice_payments(id)").eq("id", id).maybeSingle();
    if (cur) {
      // the due date can't be before the issue date, whichever of the two was changed (the other one comes from what is stored)
      const issue = String("issue_date" in update ? update.issue_date : cur.issue_date ?? "");
      const due = "due_date" in update ? (update.due_date as string | null) : ((cur.due_date as string | null) ?? null);
      if (touchesDates && due && issue && due < issue) return fail("The due date can’t be before the date you issue it.");

      if (touchesAmounts) {
        const before = shapeInvoice(cur as Record<string, unknown>);
        const after = shapeInvoice({ ...(cur as Record<string, unknown>), ...update });
        const changed = JSON.stringify(cleanItems(before.items)) !== JSON.stringify(cleanItems(after.items))
          || before.currency !== after.currency || round2(before.discount) !== round2(after.discount)
          || round2(before.discount_percent ?? 0) !== round2(after.discount_percent ?? 0) || round2(before.tax_percent) !== round2(after.tax_percent)
          || round2(before.deposit_percent) !== round2(after.deposit_percent);
        if (changed) {
          // once money has been recorded, what the invoice adds up to must not change: that would quietly rewrite what was paid
          const hasPayments = Array.isArray((cur as { payments?: unknown[] }).payments) && (cur as { payments: unknown[] }).payments.length > 0;
          if (cur.status === "paid" || cur.status === "cancelled" || hasPayments) {
            if (cur.status === "cancelled") return { ok: false, code: "cancelled", error: AMOUNTS_CANCELLED };
            const recorded = shapeInvoice(cur as Record<string, unknown>);
            return { ok: false, code: "money_recorded", error: amountsLocked(money(recorded.currency, paidSoFar(recorded))) };
          }
          // the client may already have seen the old amounts: say so and ask first
          const seen = cur.status === "sent" || Boolean(cur.first_seen_at) || Number(cur.views) > 0;
          if (seen) {
            if (!opts.confirmEdit) return { ok: false, needsConfirm: true, error: "This invoice was sent, so your client may have seen the amounts. Confirm that they will see the new amounts." };
            const was = money(before.currency, totals(before).total);
            const now = money(after.currency, totals(after).total);
            editStamp = { edited_at: new Date().toISOString(), edit_note: was === now ? "Amounts changed after sending" : `Total changed from ${was} to ${now}` };
          }
        }
      }
    }
  }
  let toWrite = { ...update, ...editStamp };
  let { error } = await supabase.from("invoices").update(toWrite).eq("id", id);
  // the database may not have edited_at yet (migration 0052): the change still saves, just without the "Updated on" stamp
  if (error && /edited_at|edit_note/.test(error.message) && Object.keys(editStamp).length) {
    toWrite = { ...update };
    ({ error } = await supabase.from("invoices").update(toWrite).eq("id", id));
  }
  // the database may not have the discount_percent column yet (migration 0023): a plain 0 can be left out, a real percentage cannot
  if (error && /discount_percent/.test(error.message) && !update.discount_percent) {
    delete update.discount_percent;
    toWrite = { ...update, ...(editStamp as object) };
    if (Object.keys(update).length) ({ error } = await supabase.from("invoices").update(toWrite).eq("id", id));
    else error = null;
  }
  if (error) return fail(/discount_percent/.test(error.message) ? "Percentage discounts aren’t available right now. Use an amount for now." : /look/.test(error.message) ? "Saving the look needs a database update first (migration 0025)." : friendly(error.message));
  if (update.items || "discount" in update || "discount_percent" in update || "tax_percent" in update) await settle(supabase, id);
  touch();
  return { ok: true };
}

/** Marks a draft as sent. Sending it again changes nothing. */
export async function markSent(id: string): Promise<Result> {
  const { supabase, user } = await requirePage();
  // Free keeps everything it made, but cannot send (owner, 18 Dec)
  const { plan, on } = await planNow(supabase, user.id);
  if (on && plan === "free") return fail(SEND_NEEDS_PLAN);
  const { data: full } = await supabase.from("invoices").select("*, payments:invoice_payments(amount,paid_on)").eq("id", id).maybeSingle();
  // a slot is used the first time an invoice is sent; one that was sent before (and taken back while limits were off) never uses another
  const full0 = full as { counted_at?: string | null; sent_at?: string | null } | null;
  const blocked = await sendBlockedMessage(supabase, user.id, "invoices", Boolean(full0?.counted_at || full0?.sent_at));
  if (blocked) return fail(blocked);
  // an invoice for nothing could never be marked paid, and would sit there as overdue for ever
  if (full && !(totals(shapeInvoice(full)).total > 0)) return fail("This invoice comes to 0, so there is nothing to ask for. Add a price first.");
  // the client's name, email and phone are copied onto the invoice as it goes out, so deleting the client later never wipes "Bill to" (the database does the same)
  let billTo: { name: string; email: string; phone: string } | null = null;
  if (full?.client_id) {
    const { data: c } = await supabase.from("invoice_clients").select("name,email,phone").eq("id", String(full.client_id)).maybeSingle();
    if (c) billTo = { name: String(c.name ?? ""), email: String(c.email ?? ""), phone: String(c.phone ?? "") };
  }
  const sentNow = { status: "sent", sent_at: new Date().toISOString() };
  let { error } = await supabase.from("invoices").update(billTo ? { ...sentNow, bill_to: billTo } : sentNow).eq("id", id).eq("status", "draft");
  // an older database has no bill_to column yet (migration 0062): send it without the copy
  if (error && /bill_to/.test(error.message)) ({ error } = await supabase.from("invoices").update(sentNow).eq("id", id).eq("status", "draft"));
  if (error) return fail(friendly(error.message));
  touch();
  return { ok: true };
}

/**
 * "Back to draft". While paid plans are on it is gone (owner, 18 Dec): taking a sent invoice back, changing its client and number
 * and sending it again made "10 invoices a month" mean "10 new ones a month", so a sent invoice stays sent (cancel it if it went
 * out by mistake). While limits are off (launch), everyone keeps it exactly as before: only while no money has been recorded on it
 * (a draft with payments would be half paid and invisible to the client), and the client's link stops working until it is sent again.
 */
export async function unsendInvoice(formData: FormData) {
  const { supabase } = await requirePage();
  const id = String(formData.get("id"));
  if (await plansEnforced()) redirect(`/dashboard/invoices/${id}?error=${encodeURIComponent(UNSEND_GONE)}`);
  const { data: cur } = await supabase.from("invoices").select("status, payments:invoice_payments(id)").eq("id", id).maybeSingle();
  if (!cur) redirect("/dashboard/invoices");
  const payments = Array.isArray((cur as { payments?: unknown[] }).payments) ? (cur as { payments: unknown[] }).payments.length : 0;
  if (cur.status === "draft") redirect(`/dashboard/invoices/${id}`);
  if (cur.status !== "sent" || payments > 0) redirect(`/dashboard/invoices/${id}?error=${encodeURIComponent("This invoice has payments or is no longer open, so it can't go back to a draft. Remove the payments first.")}`);
  const { error } = await supabase.from("invoices").update({ status: "draft", sent_at: null }).eq("id", id).eq("status", "sent");
  if (error) redirect(`/dashboard/invoices/${id}?error=${encodeURIComponent(friendly(error.message))}`);
  touch();
  redirect(withDone(`/dashboard/invoices/${id}`, "invoice-unsent"));
}

export async function cancelInvoice(formData: FormData) {
  const { supabase } = await requirePage();
  const id = String(formData.get("id"));
  const { data: cur } = await supabase.from("invoices").select("status, payments:invoice_payments(id)").eq("id", id).maybeSingle();
  if (!cur) redirect("/dashboard/invoices");
  if (cur.status === "cancelled") redirect(`/dashboard/invoices/${id}`);
  // money that landed can't be cancelled away: it would vanish from the totals
  const payments = Array.isArray((cur as { payments?: unknown[] }).payments) ? (cur as { payments: unknown[] }).payments.length : 0;
  if (cur.status === "paid" || payments > 0) redirect(`/dashboard/invoices/${id}?error=${encodeURIComponent(CANCEL_WITH_PAYMENTS)}`);
  const { error } = await supabase.from("invoices").update({ status: "cancelled", cancelled_at: new Date().toISOString() }).eq("id", id).in("status", ["draft", "sent"]);
  if (error) redirect(`/dashboard/invoices/${id}?error=${encodeURIComponent(friendly(error.message))}`);
  touch();
  redirect(withDone(`/dashboard/invoices/${id}`, "invoice-cancelled"));
}

export async function reopenInvoice(formData: FormData) {
  const { supabase } = await requirePage();
  const id = String(formData.get("id"));
  const { data } = await supabase.from("invoices").select("sent_at, status").eq("id", id).maybeSingle();
  // only a cancelled invoice can be opened again (a sent or paid one pressed twice, or from an old tab, is left as it is)
  if (data?.status === "cancelled") {
    // a cancelled draft coming back is an open draft again: with 10 already open the database says no, and the owner is told why
    const { error } = await supabase.from("invoices").update({ status: data.sent_at ? "sent" : "draft", cancelled_at: null }).eq("id", id).eq("status", "cancelled");
    if (error) redirect(`/dashboard/invoices/${id}?error=${encodeURIComponent(friendly(error.message))}`);
    await settle(supabase, id);
  }
  touch();
  redirect(withDone(`/dashboard/invoices/${id}`, "invoice-reopened"));
}

/**
 * Deletes an invoice and any money recorded on it. Drafts and cancelled ones
 * can go from the list; a sent or paid one only from inside it, after a warning
 * that its money comes off the totals (the form then sends sure=yes).
 */
export async function deleteInvoice(formData: FormData) {
  const { supabase } = await requirePage();
  const id = String(formData.get("id"));
  const sure = formData.get("sure") === "yes";
  let q = supabase.from("invoices").delete().eq("id", id);
  if (!sure) q = q.in("status", ["draft", "cancelled"]);
  const { data: gone, error } = await q.select("id");
  if (error) redirect(`/dashboard/invoices/${id}?error=${encodeURIComponent(friendly(error.message))}`);
  // nothing went: a sent or paid invoice needs the warning first (it is never deleted quietly), or it was already deleted somewhere else
  if (!gone?.length) redirect(`/dashboard/invoices?error=${encodeURIComponent(sure ? "That invoice was already deleted, maybe in another window." : "A sent invoice can only be deleted from inside it, after the warning. Open it and choose Delete this invoice.")}`);
  touch();
  redirect(withDone("/dashboard/invoices", "invoice-deleted"));
}

/**
 * Deletes the ticked invoices (Figma F2 · "Delete 3 invoices?"). The dialog
 * has already said what changes and, when money was recorded, asked them to
 * tick that they understand, so this only needs sure=yes.
 */
export async function deleteInvoices(formData: FormData) {
  const { supabase } = await requirePage();
  const ids = formData.getAll("id").map(String).filter(Boolean);
  const back = String(formData.get("back") ?? "/dashboard/invoices");
  const to = back.startsWith("/dashboard/invoices") ? back : "/dashboard/invoices";
  if (!ids.length) redirect(to);
  // never drop some quietly: ask for fewer instead
  if (ids.length > 500) redirect(`${to}${to.includes("?") ? "&" : "?"}error=${encodeURIComponent("That is more than 500 at once. Delete them in smaller groups.")}`);
  if (formData.get("sure") !== "yes") redirect(`${to}${to.includes("?") ? "&" : "?"}error=${encodeURIComponent("Tick the box to confirm, then try again.")}`);
  // only their own invoices go: the database's rules check the owner as well
  const { error } = await supabase.from("invoices").delete().in("id", ids);
  if (error) redirect(`${to}${to.includes("?") ? "&" : "?"}error=${encodeURIComponent(friendly(error.message))}`);
  touch();
  redirect(withDone(to, "invoices-deleted", ids.length));
}

/** A fresh draft with the same client, lines and ways to pay. */
export async function duplicateInvoice(formData: FormData) {
  const { supabase, user, page } = await requirePage();
  const id = String(formData.get("id"));
  const { data: src } = await supabase.from("invoices").select("*").eq("id", id).maybeSingle();
  if (!src) redirect("/dashboard/invoices");
  const blocked = await createBlockedMessage(supabase, user.id, "invoices");
  if (blocked) redirect(`/dashboard/invoices?error=${encodeURIComponent(blocked)}`);
  const billing = cleanBilling(page.billing);
  const today = todayIn(await viewerTimeZone());
  // two clicks at once can pick the same number: the database refuses the second, so try the next one
  const taken: { number: string; client_id: string | null }[] = [];
  let data: { id: string } | null = null;
  let lastError = "Couldn’t copy it.";
  for (let i = 0; i < 6 && !data; i++) {
    const made = await numberFor(supabase, user.id, (src.client_id as string | null) ?? null, undefined, taken);
    if (made.error) redirect(`/dashboard/invoices?error=${encodeURIComponent(friendly(made.error))}`);
    const res = await supabase.from("invoices").insert({
      owner: user.id, client_id: src.client_id, number: made.number, slug: privateSlug(),
      currency: src.currency, issue_date: today, due_date: addDays(today, billing.dueDays),
      items: cleanItems(src.items).map((i) => ({ ...i, id: randomSlug(8) })),
      discount: src.discount, ...(Number(src.discount_percent) > 0 ? { discount_percent: src.discount_percent } : {}), tax_percent: src.tax_percent, deposit_percent: src.deposit_percent,
      note: src.note, pay_ids: src.pay_ids, ...(src.look ? { look: src.look } : {}),
    }).select("id").single();
    if (res.data) { data = res.data as { id: string }; break; }
    lastError = friendly(res.error?.message ?? lastError);
    if (res.error?.code !== "23505") break;
    taken.push({ number: made.number, client_id: (src.client_id as string | null) ?? null });
  }
  if (!data) redirect(`/dashboard/invoices?error=${encodeURIComponent(lastError)}`);
  touch();
  redirect(withDone(`/dashboard/invoices/${data.id}/edit`, "invoice-copied"));
}

/**
 * The number a draft should take when its client is picked: it carries on from the last invoice made
 * for that client. Only for a draft whose number is one Rink made (a number typed by hand is kept),
 * and only when it would actually change. Nothing is saved here; the editor saves it with the client.
 */
export async function suggestInvoiceNumber(invoiceId: string, clientId: string): Promise<Result<{ number: string | null }>> {
  const { supabase, user } = await requirePage();
  const { data: inv } = await supabase.from("invoices").select("status,number").eq("id", invoiceId).maybeSingle();
  if (!inv || inv.status !== "draft" || !isStandardNumber(String(inv.number))) return { ok: true, number: null };
  const owned = await ownClient(supabase, clientId);
  if (!owned) return { ok: true, number: null };
  const made = await numberFor(supabase, user.id, owned, invoiceId);
  if (made.error) return fail(friendly(made.error));
  // already in this client's style (same front letters): leave it
  const samePrefix = String(inv.number).toUpperCase().split("-")[0] === made.number.split("-")[0];
  return { ok: true, number: samePrefix ? null : made.number };
}

/**
 * Old invoice links ended in the invoice number (ayo-0014), so they could be guessed. This gives
 * every one of this owner's invoices a private link. The old links stop working, so anything
 * already sent has to be sent again; the screen says so before this runs.
 */
export async function makeInvoiceLinksPrivate(): Promise<Result<{ count: number }>> {
  const { supabase, user, page } = await requirePage();
  // read 1,000 at a time (the database never gives more in one go), so none are skipped
  const { data, error } = await readAllRows<{ id: string; slug: string }>((from, to) => supabase.from("invoices").select("id,slug").eq("owner", user.id).order("id").range(from, to), 50_000);
  if (error) return fail(friendly(error.message));
  let count = 0;
  for (const r of data) {
    if (isPrivateSlug(String(r.slug))) continue;
    const { error: e } = await supabase.from("invoices").update({ slug: privateSlug() }).eq("id", r.id).eq("owner", user.id);
    if (e) return fail(friendly(e.message));
    count++;
  }
  touch();
  return { ok: true, count };
}

// ───────────────────────── money that landed
export interface NewPayment {
  invoice_id: string; amount: number; paid_on: string; method: PaidBy; note?: string;
  /** made once per Mark as paid window: the same key on the same invoice is saved once, so a double tap or retry never counts twice */
  idem_key?: string;
}

export async function recordPayment(input: NewPayment): Promise<Result<{ status: InvoiceStatus }>> {
  const { supabase, user } = await requirePage();
  const amount = round2(input.amount);
  if (!(amount > 0)) return fail("Enter how much came in.");
  if (!DATE.test(input.paid_on)) return fail("That date isn’t valid.");
  if (input.paid_on > addDays(todayIn(await viewerTimeZone()), 1)) return fail("That date is in the future.");
  const method = PAID_BY.some((m) => m.value === input.method) ? input.method : "other";
  const key = /^[A-Za-z0-9_-]{8,64}$/.test(input.idem_key ?? "") ? input.idem_key : undefined;
  const { data: full } = await supabase.from("invoices").select("*, payments:invoice_payments(amount,paid_on)").eq("id", input.invoice_id).maybeSingle();
  if (!full) return fail("That invoice was already deleted, maybe in another window. Refresh the page.");
  const inv = { id: String(full.id), status: String(full.status) };
  // a payment on a draft would send it (it shows to the client from then on): Free cannot send
  if (inv.status === "draft") {
    const { plan, on } = await planNow(supabase, user.id);
    if (on && plan === "free") return fail(SEND_NEEDS_PLAN);
    const f0 = full as { counted_at?: string | null; sent_at?: string | null };
    const blocked = await sendBlockedMessage(supabase, user.id, "invoices", Boolean(f0.counted_at || f0.sent_at));
    if (blocked) return fail(blocked);
  }
  if (inv.status === "cancelled") return fail("This invoice was cancelled. Open it again first.");
  // a typo like 18,000 on a 1,800 invoice would inflate the earnings: refuse more than what is still owed
  // (friendly messages here; the database repeats the check under a lock, so two tabs at once can't both get past it)
  const shaped = shapeInvoice(full);
  const owed = round2(totals(shaped).total - paidSoFar(shaped));
  if (owed <= 0 && inv.status === "paid") return fail("This invoice is already fully paid. If you tapped twice, nothing more was added.");
  if (owed > 0 && amount > owed + 0.005) return fail(`That is more than the ${money(shaped.currency, owed)} still owed. Check the amount.`);
  // no key (an older screen): the same payment twice within two minutes is a double tap or a retry after a lost reply
  if (!key) {
    const { data: lately } = await supabase.from("invoice_payments").select("id").eq("invoice_id", input.invoice_id).eq("amount", amount).eq("paid_on", input.paid_on).gte("created_at", new Date(Date.now() - 120_000).toISOString()).limit(1);
    if (lately?.length) return { ok: true, status: inv.status as InvoiceStatus };
  }
  const row: Record<string, unknown> = { invoice_id: input.invoice_id, amount, paid_on: input.paid_on, method, note: (input.note ?? "").slice(0, 200) };
  let { error } = await supabase.from("invoice_payments").insert(key ? { ...row, idem_key: key } : row);
  // the database has no idem_key column yet (migration 0052): save it without, as before
  if (error && key && /idem_key/.test(error.message) && error.code !== "23505") ({ error } = await supabase.from("invoice_payments").insert(row));
  // the same key again = the same payment arriving twice: it is already saved, so this is a success, not a second payment
  else if (error && key && error.code === "23505") error = null;
  if (error) return fail(friendly(error.message));
  // the owner has now looked at the money: the client's "I have paid this" is answered. Left in place, it would come back as a fresh
  // "someone says they have paid" notice if this payment was undone later.
  if ((full as { client_says_paid_at?: string | null }).client_says_paid_at) await supabase.from("invoices").update({ client_says_paid_at: null }).eq("id", input.invoice_id);
  await settle(supabase, input.invoice_id);
  const { data: after } = await supabase.from("invoices").select("status").eq("id", input.invoice_id).maybeSingle();
  touch();
  return { ok: true, status: (after?.status ?? inv.status) as InvoiceStatus };
}

/**
 * Switches automatic reminders on or off for one invoice. They need the client's email (they are emailed,
 * with a link to the invoice), and only a sent invoice can have them. Nothing goes out until the next daily run.
 */
export async function setAutoRemind(id: string, on: boolean): Promise<Result> {
  if (!CLIENT_REMINDER_EMAILS) return fail("Automatic reminders aren’t available yet. Use the WhatsApp or Email reminder buttons on the invoice.");
  const { supabase, user } = await requirePage();
  const { data } = await supabase.from("invoices").select("status, client:invoice_clients(email)").eq("id", id).maybeSingle();
  if (!data) return fail("That invoice was already deleted, maybe in another window. Refresh the page.");
  if (on) {
    const { plan, on: enforced } = await planNow(supabase, user.id);
    if (enforced && plan === "free") return fail(SEND_NEEDS_PLAN);
    const client = (Array.isArray(data.client) ? data.client[0] : data.client) as { email?: string } | null;
    if (!client?.email?.trim()) return fail("Add your client’s email first, so we know where to send it.");
    if (data.status !== "sent") return fail("Reminders start once the invoice is sent.");
  }
  const { error } = await supabase.from("invoices").update({ auto_remind: on }).eq("id", id);
  if (error) return fail(/auto_remind/.test(error.message) ? "Automatic reminders aren’t available right now. This is on our side. Try again later." : friendly(error.message));
  touch();
  return { ok: true };
}

/** "They have not paid after all": clears the client's claim so the notice goes away. */
export async function clearSaysPaid(formData: FormData) {
  const { supabase } = await requirePage();
  const id = String(formData.get("id"));
  await supabase.from("invoices").update({ client_says_paid_at: null }).eq("id", id);
  touch();
  redirect(withDone(String(formData.get("back") || "/dashboard/invoices"), "paid-claim-cleared"));
}

/** "Mark as not paid": removes one recorded payment; the invoice goes back to sent (or overdue by its due date), paid_at is cleared, the amounts can be edited again once no money is left. Allowed on every plan. */
export async function deletePayment(formData: FormData) {
  const { supabase } = await requirePage();
  const id = String(formData.get("id"));
  const invoiceId = String(formData.get("invoice_id"));
  // only this invoice's own payment, and only the signed-in owner's (the database checks the owner too); a payment that is already gone is not an error, so pressing it twice is safe
  // removing a payment never touches the invoice's slot: sent_at and counted_at stay as they are
  const { error } = await supabase.from("invoice_payments").delete().eq("id", id).eq("invoice_id", invoiceId);
  if (error) redirect(`/dashboard/invoices/${invoiceId}?error=${encodeURIComponent(friendly(error.message))}`);
  await settle(supabase, invoiceId);
  touch();
  redirect(withDone(`/dashboard/invoices/${invoiceId}`, "payment-removed"));
}

// ───────────────────────── clients
/** What a refused "add a client" says besides the words: which upgrade window the screen can open (Free: saved clients, Starter: more clients). */
export type AddClientResult = { ok: true; client: ClientRow } | { ok: false; error: string; upgrade?: "clients" | "moreClients" };

export async function addClient(input: { name: string; email?: string; phone?: string }): Promise<AddClientResult> {
  const { supabase, user } = await requirePage();
  const name = input.name.trim().slice(0, 80);
  if (!name) return fail("Add their name.");
  const problem = contactProblem((input.email ?? "").trim(), (input.phone ?? "").trim());
  if (problem) return fail(problem);
  const upgradeFor = async () => ((await planNow(supabase, user.id)).plan === "free" ? "clients" : "moreClients") as "clients" | "moreClients";
  const blocked = await createBlockedMessage(supabase, user.id, "clients");
  if (blocked) return { ok: false, error: blocked, upgrade: await upgradeFor() };
  const { data, error } = await supabase.from("invoice_clients").insert({
    owner: user.id, name, email: (input.email ?? "").trim().slice(0, 120), phone: (input.phone ?? "").trim().slice(0, 40),
  }).select("*").single();
  if (error && /plan_limit:clients/.test(error.message)) return { ok: false, error: friendly(error.message), upgrade: await upgradeFor() };
  if (error || !data) return fail(friendly(error?.message ?? "Couldn’t save them."));
  touch();
  return { ok: true, client: data as ClientRow };
}

/** Form version for the Clients screen. */
export async function addClientForm(formData: FormData) {
  const res = await addClient({ name: String(formData.get("name") ?? ""), email: String(formData.get("email") ?? ""), phone: String(formData.get("phone") ?? "") });
  if (!res.ok) redirect(`/dashboard/invoices/clients?add=1&error=${encodeURIComponent(res.error)}`);
  redirect(withDone(`/dashboard/invoices/clients?c=${res.client.id}`, "client-added"));
}

export async function updateClient(formData: FormData) {
  const { supabase } = await requirePage();
  const id = String(formData.get("id"));
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  if (!name) redirect(`/dashboard/invoices/clients?c=${id}&error=${encodeURIComponent("Add their name.")}`);
  const problem = contactProblem(String(formData.get("email") ?? "").trim(), String(formData.get("phone") ?? "").trim());
  if (problem) redirect(`/dashboard/invoices/clients?c=${id}&error=${encodeURIComponent(problem)}`);
  const { error } = await supabase.from("invoice_clients").update({
    name, email: String(formData.get("email") ?? "").trim().slice(0, 120), phone: String(formData.get("phone") ?? "").trim().slice(0, 40),
  }).eq("id", id);
  if (error) redirect(`/dashboard/invoices/clients?c=${id}&error=${encodeURIComponent(friendly(error.message))}`);
  touch();
  redirect(withDone(`/dashboard/invoices/clients?c=${id}`, "client-saved"));
}

/**
 * Removes a client from the list. Their invoices stay, and every one that was sent keeps who it was billed to: the name, email and phone
 * are copied onto it first (the database does the same in a trigger, migration 0062; this covers a database that has not run it yet).
 */
export async function deleteClient(formData: FormData) {
  const { supabase } = await requirePage();
  const id = String(formData.get("id"));
  const { data: c } = await supabase.from("invoice_clients").select("name,email,phone").eq("id", id).maybeSingle();
  if (c) {
    // best effort: an older database has no bill_to column, and the delete still goes ahead
    await supabase.from("invoices").update({ bill_to: { name: String(c.name ?? ""), email: String(c.email ?? ""), phone: String(c.phone ?? "") } }).eq("client_id", id).not("sent_at", "is", null).is("bill_to", null);
  }
  const { error } = await supabase.from("invoice_clients").delete().eq("id", id);
  if (error) redirect(`/dashboard/invoices/clients?error=${encodeURIComponent(friendly(error.message))}`);
  touch();
  redirect(withDone("/dashboard/invoices/clients", "client-deleted"));
}

// ───────────────────────── ways to pay and look (saved on the page)
export async function saveBilling(patch: Partial<Billing>): Promise<Result> {
  const { supabase, page } = await requirePage();
  const current = cleanBilling(page.billing);
  const next = cleanBilling({
    ...current,
    ...patch,
    pay: patch.pay !== undefined ? cleanPay(patch.pay) : current.pay,
    look: patch.look !== undefined ? cleanLook(patch.look) : current.look,
    // saved templates change only through saveTemplate / rename / delete, which check the plan's number
    templates: current.templates,
  });
  const { error } = await supabase.from("pages").update({ billing: next }).eq("id", page.id);
  if (error) return fail(friendly(error.message));
  touch();
  return { ok: true };
}

/** What the owner uses most (colour, font, logo, look, the line under the name) is remembered for the next invoice. Words and columns are not. */
export async function saveBrand(look: InvoiceLook): Promise<Result> {
  const { supabase, page } = await requirePage();
  const current = cleanBilling(page.billing);
  const l = cleanLook(look);
  const next = cleanBilling({ ...current, tagline: l.tagline ?? current.tagline, look: { ...current.look, colour: l.colour, font: l.font, logo: l.logo, template: l.template } });
  const { error } = await supabase.from("pages").update({ billing: next }).eq("id", page.id);
  if (error) return fail(friendly(error.message));
  return { ok: true };
}

async function writeTemplates(templates: ReturnType<typeof cleanBilling>["templates"]): Promise<Result> {
  const { supabase, page } = await requirePage();
  const current = cleanBilling(page.billing);
  const { error } = await supabase.from("pages").update({ billing: cleanBilling({ ...current, templates }) }).eq("id", page.id);
  if (error) return fail(friendly(error.message));
  touch();
  return { ok: true };
}

/** A refused save says which templates it could update instead (the same name, or the one the plan keeps). */
export type SaveTemplateResult = { ok: true; id: string; name: string; updated?: boolean } | { ok: false; error: string; replace?: { id: string; name: string }[] };

/**
 * "Save as template": keeps this invoice's whole look (words, columns, line under the name, layout and look, colour, font, logo).
 * `replaceId` updates a template you already have with this look (it keeps its name): that is not a new template, so it never counts against the plan.
 */
export async function saveTemplate(name: string, look: InvoiceLook, makeDefault: boolean, replaceId?: string): Promise<SaveTemplateResult> {
  const { supabase, user, page } = await requirePage();
  const current = cleanBilling(page.billing);
  if (replaceId) {
    const old = current.templates.find((t) => t.id === replaceId);
    if (!old) return fail("That template is not there any more. Save it as a new one instead.");
    const list = current.templates.map((t) => (t.id === replaceId ? { ...t, look: cleanLook(look), ...(makeDefault ? { isDefault: true } : {}) } : makeDefault ? { ...t, isDefault: false } : t));
    const r = await writeTemplates(list);
    return r.ok ? { ok: true, id: old.id, name: old.name, updated: true } : r;
  }
  const clean = name.replace(/\s+/g, " ").trim().slice(0, TEMPLATE_NAME_MAX);
  if (!clean) return fail("Give the template a name.");
  const same = current.templates.find((t) => t.name.toLowerCase() === clean.toLowerCase());
  if (same) return { ok: false, error: "You already have a template with that name. Update it, or pick another name.", replace: [{ id: same.id, name: same.name }] };
  const { plan, limits } = await planNow(supabase, user.id);
  // null = no limit (Pro): there is no cap of our own either
  const cap = limits.templates;
  if (cap !== null && current.templates.length >= cap) {
    return cap === 0
      ? fail("Saved templates are on the Starter plan.")
      : { ok: false, error: plan === "starter" && cap === 1 ? TEMPLATE_FULL : `Your ${PLAN_NAME[plan]} plan keeps ${cap} templates. Update one, or upgrade to Pro for unlimited.`, replace: current.templates.map((t) => ({ id: t.id, name: t.name })) };
  }
  const id = randomSlug(8);
  const list = [...current.templates.map((t) => (makeDefault ? { ...t, isDefault: false } : t)), { id, name: clean, look: cleanLook(look), ...(makeDefault ? { isDefault: true } : {}) }];
  const r = await writeTemplates(list);
  return r.ok ? { ok: true, id, name: clean } : r;
}

export async function renameTemplate(id: string, name: string): Promise<Result> {
  const { page } = await requirePage();
  const clean = name.replace(/\s+/g, " ").trim().slice(0, TEMPLATE_NAME_MAX);
  if (!clean) return fail("Give the template a name.");
  const current = cleanBilling(page.billing);
  if (current.templates.some((t) => t.id !== id && t.name.toLowerCase() === clean.toLowerCase())) return fail("You already have a template with that name.");
  return writeTemplates(current.templates.map((t) => (t.id === id ? { ...t, name: clean } : t)));
}

export async function makeTemplateDefault(id: string | null): Promise<Result> {
  const { page } = await requirePage();
  const current = cleanBilling(page.billing);
  return writeTemplates(current.templates.map((t) => ({ ...t, isDefault: t.id === id })));
}

export async function deleteTemplate(id: string): Promise<Result> {
  const { page } = await requirePage();
  const current = cleanBilling(page.billing);
  return writeTemplates(current.templates.filter((t) => t.id !== id));
}

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

export async function uploadInvoiceLogo(formData: FormData): Promise<Result<{ url: string }>> {
  const { supabase, user } = await requirePage();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Choose a picture first.");
  if (file.size > 3_000_000) return fail("That picture is over 3 MB.");
  if (!IMAGE_TYPES.includes(file.type)) return fail("Use a PNG, JPG or WebP.");
  const kind = await sniffImage(file); // the real type, not what the browser says
  if (!kind || !IMAGE_TYPES.includes(kind)) return fail("That file isn’t a picture we can use. Use a PNG, JPG or WebP.");
  const path = `${user.id}/invoice-logo-${Date.now()}.${EXT_OF[kind]}`;
  const { error } = await supabase.storage.from("avatars").upload(path, file, { contentType: kind, upsert: true });
  if (error) return fail(error.message);
  return { ok: true, url: supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl };
}
