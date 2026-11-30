import { notFound } from "next/navigation";
import { FormPage } from "@/components/forms/FormTabs";
import { ResponsesView } from "@/components/forms/ResponsesView";
import { loadForm, loadResponses } from "@/lib/form-data";
import { perDay } from "@/lib/forms";
import { getPlan, PLAN_LIMITS } from "@/lib/plan-limits";
import { todayIn } from "@/lib/range";
import { requirePage } from "@/lib/session";
import { viewerTimeZone } from "@/lib/stats-load";

export const metadata = { title: "Answers" };

export default async function FormResponses({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string }> }) {
  const [{ id }, { view }] = await Promise.all([params, searchParams]);
  const { supabase, user } = await requirePage();
  const form = await loadForm(supabase, id);
  if (!form) notFound();
  const [rows, plan, tz] = await Promise.all([loadResponses(supabase, form.id), getPlan(supabase, user.id), viewerTimeZone()]);
  const unread = rows.filter((r) => !r.read_at).length;
  return (
    <FormPage form={form} on="responses" unread={unread}>
      <ResponsesView
        key={form.id + (view ?? "")}
        form={form} rows={rows} view={view === "summary" ? "summary" : "inbox"} base="/dashboard/forms" tz={tz}
        days={perDay(rows, 30, todayIn(tz))} csv={PLAN_LIMITS[plan].csvExport}
      />
    </FormPage>
  );
}
