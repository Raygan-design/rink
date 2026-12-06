import { notFound } from "next/navigation";
import { FormsScreen } from "@/components/forms/FormsScreen";
import { demoForms } from "@/lib/demo-forms";

/** Local only: the Forms screen with sample forms. ?empty=1 shows the first-time screen. */
export default async function DemoForms({ searchParams }: { searchParams: Promise<{ empty?: string; error?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { empty, error } = await searchParams;
  return <FormsScreen demo forms={empty ? [] : demoForms()} error={error ? "Couldn’t load your forms. Check your connection and try again." : undefined} />;
}
