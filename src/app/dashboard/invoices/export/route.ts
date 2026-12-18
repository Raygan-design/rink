import { NextResponse, type NextRequest } from "next/server";
import { csvLine, invoicesCsv } from "@/lib/csv";
import { INVOICE_LOAD_CAP, loadInvoicing } from "@/lib/invoice-data";
import { getPlan } from "@/lib/plan-limits";
import { effectiveLimits } from "@/lib/plan-switch-server";
import { todayIn } from "@/lib/range";
import { tzFromCookie } from "@/lib/stats";
import { createClient, hasSupabase } from "@/lib/supabase/server";

/**
 * Download every invoice as a spreadsheet (CSV): one line per invoice. Same rules as the form answers download:
 * only the signed-in owner, only on a plan that includes downloads, and it reads through their own session,
 * so another person's invoices can't come back whatever is typed in the address.
 */
export async function GET(req: NextRequest) {
  if (!hasSupabase()) return new NextResponse("Not set up", { status: 503 });
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new NextResponse("Please sign in", { status: 401 });
  const plan = await getPlan(supabase, auth.user.id);
  if (!(await effectiveLimits(plan)).csvExport) return new NextResponse("Downloads are on the Pro plan", { status: 403 });

  const data = await loadInvoicing(supabase);
  if (data.error) return new NextResponse("Couldn't read your invoices. Please try again.", { status: 500 });
  const tz = tzFromCookie(req.cookies.get("rink_tz")?.value);
  const today = todayIn(tz);

  let body = invoicesCsv(data.invoices, tz, today);
  // never cut quietly: if there were more invoices than fit, the file says so on its last line
  if (data.limited) body += csvLine(["Note", `Only the newest ${INVOICE_LOAD_CAP.toLocaleString("en-US")} invoices are in this file.`]);
  return new NextResponse("﻿" + body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="rink-invoices-${today}.csv"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
