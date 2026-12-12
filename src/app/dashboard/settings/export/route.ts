import { NextResponse } from "next/server";
import { DB_PAGE } from "@/lib/page-all";
import { requirePage } from "@/lib/session";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * "Download my data first" (Settings → Delete account): one JSON file with the account's page, cards, short links,
 * forms with their answers, and invoices with clients and payments. Read with the owner's own login, so the
 * database's row rules decide what is included (only their own rows).
 *
 * Nothing is cut at 1,000 any more: every list is read 1,000 rows at a time and written to the file as it goes
 * (so a big account does not have to fit in memory), and the answers and payments are read per form and per
 * batch of invoices instead of one question with a long list. Each list stops only at ROW_CAP rows; if one ever
 * does, the file says which in "notes" at the end. The time limit is 60 seconds: if it runs out the file ends
 * with a note saying so instead of looking finished. Click-by-click history is left out (the counts are in
 * Insights and its CSV download).
 */
const ROW_CAP = 200_000;
const BUDGET_MS = 50_000;
const IN_BATCH = 100;

type Q = {
  eq: (c: string, v: string) => Q; in: (c: string, v: string[]) => Q; order: (c: string) => Q; range: (a: number, b: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;
};

export async function GET() {
  const { supabase, user, page } = await requirePage();
  const startedAt = Date.now();
  const notes: string[] = [];
  const enc = new TextEncoder();

  /** Rows of one table, 1,000 at a time (newest id order), while the time lasts. `filter` narrows the question. */
  async function* rowsOf(table: string, filter: (q: Q) => Q): AsyncGenerator<unknown[]> {
    for (let from = 0; from < ROW_CAP; from += DB_PAGE) {
      if (Date.now() - startedAt > BUDGET_MS) { notes.push(`${table}: stopped early because the download ran out of time. Try again, or write to support.`); return; }
      const q = filter(supabase.from(table).select("*") as unknown as Q).order("id");
      const { data, error } = await q.range(from, Math.min(from + DB_PAGE, ROW_CAP) - 1);
      if (error) { console.error(`[export] ${table}:`, error.message); notes.push(`${table}: couldn't read this part. Try again, or write to support.`); return; }
      if (data?.length) yield data;
      if ((data?.length ?? 0) < DB_PAGE) return;
      if (from + DB_PAGE >= ROW_CAP) notes.push(`${table}: the file holds the first ${ROW_CAP.toLocaleString("en-GB")} rows. Write to support for the rest.`);
    }
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const w = (s: string) => controller.enqueue(enc.encode(s));
      let first = true;
      const key = (k: string) => { w(`${first ? "" : ",\n"}${JSON.stringify(k)}: `); first = false; };
      const value = (k: string, v: unknown) => { key(k); w(JSON.stringify(v, null, 2)); };
      /** writes a list one page at a time; `batches` may give several sets of rows one after another */
      const list = async (k: string, batches: AsyncGenerator<unknown[]>[] | AsyncGenerator<unknown[]>) => {
        key(k);
        w("[");
        let n = 0;
        for (const g of Array.isArray(batches) ? batches : [batches]) {
          for await (const rows of g) {
            for (const r of rows) { w(`${n++ ? ",\n" : "\n"}${JSON.stringify(r)}`); }
          }
        }
        w(n ? "\n]" : "]");
      };
      /** rows that belong to many parents (answers per form, payments per invoice): asked for in small batches of parents */
      const idsOf = async (table: string, filter: (q: Q) => Q) => {
        const ids: string[] = [];
        for await (const rows of rowsOf(table, filter)) for (const r of rows) ids.push((r as { id: string }).id);
        return ids;
      };
      async function* perParent(table: string, column: string, parents: string[]): AsyncGenerator<unknown[]> {
        for (let i = 0; i < parents.length; i += IN_BATCH) {
          yield* rowsOf(table, (q) => q.in(column, parents.slice(i, i + IN_BATCH)));
        }
      }
      try {
        w("{\n");
        value("about", `Your Rink data, downloaded ${new Date().toISOString()}. Every list is complete unless "notes" at the end says otherwise.`);
        value("account", { email: user.email, created_at: user.created_at });
        value("page", page);
        await list("cards", rowsOf("blocks", (q) => q.eq("page_id", page.id)));
        await list("short_links", rowsOf("links", (q) => q.eq("owner", user.id)));
        // the ids are read first (a thin pass), then the full rows are written, then the answers per form
        const formIds = await idsOf("forms", (q) => q.eq("owner", user.id));
        await list("forms", rowsOf("forms", (q) => q.eq("owner", user.id)));
        await list("form_answers", perParent("form_responses", "form_id", formIds));
        await list("invoice_clients", rowsOf("invoice_clients", (q) => q.eq("owner", user.id)));
        const invoiceIds = await idsOf("invoices", (q) => q.eq("owner", user.id));
        await list("invoices", rowsOf("invoices", (q) => q.eq("owner", user.id)));
        await list("invoice_payments", perParent("invoice_payments", "invoice_id", invoiceIds));
        value("notes", notes);
        w("\n}\n");
      } catch (e) {
        console.error("[export]", e instanceof Error ? e.message : e);
        // keep the file valid JSON and say it is not complete
        try { w(`${first ? "" : ",\n"}"notes": ${JSON.stringify([...notes, "The download stopped part way. Try again, or write to support."])}\n}\n`); } catch { /* the connection is gone */ }
      }
      controller.close();
    },
  });

  return new NextResponse(stream, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="rink-${page.username}-data.json"`,
      "cache-control": "no-store",
    },
  });
}
