import { NextResponse } from "next/server";
import { requirePage } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * "Download my data first" (Settings → Delete account): one JSON file with the account's page, cards, short links,
 * forms with their answers, and invoices with clients and payments. Read with the owner's own login, so the
 * database's row rules decide what is included (only their own rows). Each list is capped so the file stays a
 * sensible size; click-by-click history is left out (the counts are in Insights and its CSV download).
 */
const CAP = 5000;
const ANSWERS_CAP = 20000;

export async function GET() {
  const { supabase, user, page } = await requirePage();
  const read = async (table: string, build: (q: ReturnType<typeof supabase.from>) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>) => {
    const { data, error } = await build(supabase.from(table));
    if (error) { console.error(`[export] ${table}:`, error.message); return { error: "Couldn't read this part. Try again, or write to support." }; }
    return data ?? [];
  };
  const [blocks, links, forms, clients, invoices] = await Promise.all([
    read("blocks", (q) => q.select("*").eq("page_id", page.id).limit(CAP)),
    read("links", (q) => q.select("*").eq("owner", user.id).limit(CAP)),
    read("forms", (q) => q.select("*").eq("owner", user.id).limit(CAP)),
    read("invoice_clients", (q) => q.select("*").eq("owner", user.id).limit(CAP)),
    read("invoices", (q) => q.select("*").eq("owner", user.id).limit(CAP)),
  ]);
  const formIds = Array.isArray(forms) ? (forms as { id: string }[]).map((f) => f.id) : [];
  const invoiceIds = Array.isArray(invoices) ? (invoices as { id: string }[]).map((i) => i.id) : [];
  const answers = formIds.length ? await read("form_responses", (q) => q.select("*").in("form_id", formIds.slice(0, 500)).limit(ANSWERS_CAP)) : [];
  const payments = invoiceIds.length ? await read("invoice_payments", (q) => q.select("*").in("invoice_id", invoiceIds.slice(0, 1000)).limit(CAP)) : [];

  const body = {
    about: `Your Rink data, downloaded ${new Date().toISOString()}. Lists stop at ${CAP} items (answers at ${ANSWERS_CAP}).`,
    account: { email: user.email, created_at: user.created_at },
    page, cards: blocks, short_links: links, forms, form_answers: answers,
    invoice_clients: clients, invoices, invoice_payments: payments,
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="rink-${page.username}-data.json"`,
      "cache-control": "no-store",
    },
  });
}
