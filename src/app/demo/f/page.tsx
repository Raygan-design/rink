import { notFound } from "next/navigation";
import { FormFill } from "@/components/forms/FormFill";
import { DEMO_FORM } from "@/lib/demo-forms";
import { DEFAULT_THEME } from "@/lib/types";

/** Local only: what a visitor sees at rinkbio.com/f/name. ?closed=1 shows the closed form. Sending needs the database, so it says so. */
export default async function DemoPublicForm({ searchParams }: { searchParams: Promise<{ closed?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { closed } = await searchParams;
  return <FormFill slug={DEMO_FORM.slug} theme={DEFAULT_THEME} owner={{ name: "Zuri Bloom", username: "zuribloom", avatar: null }}
    form={{ ...DEMO_FORM, status: closed ? "closed" : "open" }} />;
}
