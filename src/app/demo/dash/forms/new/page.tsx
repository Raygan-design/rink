import { notFound } from "next/navigation";
import { FormsScreen } from "@/components/forms/FormsScreen";
import { NewForm } from "@/components/forms/NewForm";
import { demoForms } from "@/lib/demo-forms";

/** Local only: the New form window over the sample list. */
export default async function DemoNewForm({ searchParams }: { searchParams: Promise<{ template?: string; step?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { template } = await searchParams;
  return <><FormsScreen demo forms={demoForms()} /><NewForm demo back="/demo/dash/forms" start={template} /></>;
}
