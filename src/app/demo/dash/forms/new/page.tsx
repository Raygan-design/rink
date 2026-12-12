import { FormsScreen } from "@/components/forms/FormsScreen";
import { NewForm } from "@/components/forms/NewForm";
import { demoForms } from "@/lib/demo-forms";

/** Local only: the New form window over the sample list. */
export default async function DemoNewForm({ searchParams }: { searchParams: Promise<{ template?: string; step?: string }> }) {
  const { template } = await searchParams;
  return <><FormsScreen demo forms={demoForms()} /><NewForm demo back="/demo/dash/forms" start={template} /></>;
}
