import { notFound } from "next/navigation";
import { DashPage } from "@/components/dashboard/DashPage";
import { PageLanding } from "@/components/dashboard/PageLanding";
import { demoBlocks, demoPage } from "@/lib/demo";
import { DEMO_BASE, DEMO_PAGE_URL } from "@/lib/demo-dash";

/** Local only: the phone Page tab with sample data. */
export default function DemoPageLanding({ searchParams }: { searchParams: Promise<{ empty?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  return <Inner searchParams={searchParams} />;
}

async function Inner({ searchParams }: { searchParams: Promise<{ empty?: string }> }) {
  const { empty } = await searchParams;
  const p = demoPage("list");
  return (
    <DashPage demo title="Page" max="max-w-[480px]">
      <PageLanding
        base={DEMO_BASE}
        page={p} blocks={empty ? [] : demoBlocks()} url={DEMO_PAGE_URL} name="Zuri Bloom"
        tiles={[
          { label: "Page views", value: "1,284", delta: { text: "+18%", good: true, after: "vs last week" } },
          { label: "Card taps", value: "312", delta: { text: "+9%", good: true, after: "vs last week" } },
        ]}
        topCard="New video · 128"
      />
    </DashPage>
  );
}
