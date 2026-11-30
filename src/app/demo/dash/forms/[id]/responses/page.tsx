import { notFound } from "next/navigation";
import { FormPage } from "@/components/forms/FormTabs";
import { ResponsesView } from "@/components/forms/ResponsesView";
import { DEMO_FORM, demoResponses } from "@/lib/demo-forms";
import { perDay } from "@/lib/forms";

/** Local only: the answers with sample data. ?view=summary for the charts, ?empty=1 for none yet, ?plan=free for the locked CSV button. */
export default async function DemoResponses({ searchParams }: { searchParams: Promise<{ view?: string; empty?: string; plan?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { view, empty, plan } = await searchParams;
  const rows = empty ? [] : demoResponses();
  return (
    <FormPage demo form={DEMO_FORM} on="responses" unread={rows.filter((r) => !r.read_at).length}>
      <ResponsesView demo key={view ?? "inbox"} form={DEMO_FORM} rows={rows} view={view === "summary" ? "summary" : "inbox"} base="/demo/dash/forms"
        days={perDay(rows, 30, new Date().toISOString().slice(0, 10))} csv={plan !== "free"} />
    </FormPage>
  );
}
