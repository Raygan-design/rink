import { demoGate, demoPlan } from "@/lib/demo-gate";
import { FormsScreen } from "@/components/forms/FormsScreen";
import { demoForms } from "@/lib/demo-forms";

/** Local only: the Forms screen with sample forms. ?empty=1 shows the first-time screen. */
export default async function DemoForms({ searchParams }: { searchParams: Promise<{ empty?: string; error?: string; plan?: string; full?: string; used?: string }> }) {
  const { empty, error, plan, full, used } = await searchParams;
  return <FormsScreen demo gate={demoGate("forms", demoPlan(plan), full === "1", used ? Number(used) : undefined)} forms={empty ? [] : demoForms()} error={error ? "Couldn’t load your forms. Check your connection and try again." : undefined} />;
}
