import { FormsScreen } from "@/components/forms/FormsScreen";
import { loadForms } from "@/lib/form-data";
import { loadGate } from "@/lib/plan-gate";
import { requirePage } from "@/lib/session";
import { viewerTimeZone } from "@/lib/stats-load";

export const metadata = { title: "Forms" };

export default async function Forms({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const { supabase, page } = await requirePage();
  const [data, tz, gate] = await Promise.all([loadForms(supabase), viewerTimeZone(), loadGate(supabase, page.owner, "forms")]);
  return <FormsScreen forms={data.forms} error={sp.error ?? data.error} notice={data.notice ?? undefined} tz={tz} gate={gate} />;
}
