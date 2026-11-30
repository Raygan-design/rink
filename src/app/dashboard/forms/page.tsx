import { FormsScreen } from "@/components/forms/FormsScreen";
import { loadForms } from "@/lib/form-data";
import { requirePage } from "@/lib/session";

export const metadata = { title: "Forms" };

export default async function Forms({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requirePage();
  const data = await loadForms(supabase);
  return <FormsScreen forms={data.forms} error={sp.error ?? data.error} notice={data.notice ?? undefined} />;
}
