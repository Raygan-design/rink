import { FormsScreen } from "@/components/forms/FormsScreen";
import { NewForm } from "@/components/forms/NewForm";
import { loadForms } from "@/lib/form-data";
import { requirePage } from "@/lib/session";
import { viewerTimeZone } from "@/lib/stats-load";

export const metadata = { title: "New form" };

/** The New form window over the Forms list (Figma G5, G5b). */
export default async function NewFormPage({ searchParams }: { searchParams: Promise<{ template?: string }> }) {
  const { template } = await searchParams;
  const { supabase } = await requirePage();
  const [data, tz] = await Promise.all([loadForms(supabase), viewerTimeZone()]);
  return (
    <>
      <FormsScreen forms={data.forms} notice={data.notice ?? undefined} tz={tz} />
      <NewForm start={template} />
    </>
  );
}
