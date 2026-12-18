import { NextResponse, type NextRequest } from "next/server";
import { formCsv } from "@/lib/csv";
import { loadForm, loadResponsesPaged } from "@/lib/form-data";
import { csvLine } from "@/lib/csv";
import { getPlan } from "@/lib/plan-limits";
import { effectiveLimits } from "@/lib/plan-switch-server";
import { tzFromCookie } from "@/lib/stats";
import { createClient, hasSupabase } from "@/lib/supabase/server";

const MAX_ROWS = 50_000; // read 1,000 at a time

/**
 * Download a form's answers as a spreadsheet (CSV): one line per answer, one column per question.
 * Same rules as the analytics download: only the signed-in owner, only on a plan that includes it, and it reads
 * through their own session, so another person's form can't come back whatever is typed in the address.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!hasSupabase()) return new NextResponse("Not set up", { status: 503 });
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new NextResponse("Please sign in", { status: 401 });
  const plan = await getPlan(supabase, auth.user.id);
  if (!(await effectiveLimits(plan)).csvExport) return new NextResponse("Downloads are on the Pro plan", { status: 403 });

  const { id } = await params;
  const form = await loadForm(supabase, id);
  if (!form) return new NextResponse("Not found", { status: 404 });
  const { rows, capped } = await loadResponsesPaged(supabase, form.id, MAX_ROWS);
  const tz = tzFromCookie(req.cookies.get("rink_tz")?.value);

  let body = formCsv(form, rows, tz);
  // never cut quietly: if there were more answers than fit, the file says so on its last line
  if (capped) body += csvLine(["Note", `Only the newest ${MAX_ROWS.toLocaleString("en-US")} answers are in this file. Older ones are still in Answers.`]);
  const name = `rink-form-${form.slug.replace(/[^a-z0-9_-]/gi, "")}`;
  return new NextResponse("﻿" + body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}.csv"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
