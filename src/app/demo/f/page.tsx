import { notFound } from "next/navigation";
import { FormFill } from "@/components/forms/FormFill";
import { DEMO_FORM, DEMO_THEME } from "@/lib/demo-forms";

/** Local only: what a visitor sees at rinkbio.com/f/name. ?state=done or closed shows those screens. Sending needs the database, so it says so. */
export default async function DemoPublicForm({ searchParams }: { searchParams: Promise<{ closed?: string; state?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { closed, state } = await searchParams;
  const forceState = state === "done" ? "done" : state === "closed" || closed ? "closed" : undefined;
  return <FormFill slug={DEMO_FORM.slug} theme={DEMO_THEME} owner={{ name: "Zuri Bloom", username: "zuribloom", avatar: null }}
    form={{ ...DEMO_FORM, thank_you: "Thanks! I got your message. I will reply within a day. If it is urgent, send me a WhatsApp.", closed_message: "Zuri is not taking answers right now. Please check back soon, or visit the page below.", status: "open" }} forceState={forceState} />;
}
