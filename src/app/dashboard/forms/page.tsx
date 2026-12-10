import { timed } from "@/lib/timing";
import { FormsScreen } from "@/components/forms/FormsScreen";
import { loadForms } from "@/lib/form-data";
import { requirePage } from "@/lib/session";
import { viewerTimeZone } from "@/lib/stats-load";

export const metadata = { title: "Forms" };

export default async function Forms({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requirePage();
  const [data, tz] = await Promise.all([timed("forms.load", loadForms(supabase)), timed("forms.tz", viewerTimeZone())]);
  return <FormsScreen forms={data.forms} error={sp.error ?? data.error} notice={data.notice ?? undefined} tz={tz} />;
}
