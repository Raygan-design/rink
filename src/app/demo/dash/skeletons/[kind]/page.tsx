import { notFound } from "next/navigation";
import { DashSkeleton, type SkeletonKind } from "@/components/dashboard/DashSkeleton";

const KINDS: SkeletonKind[] = ["home", "list", "links", "biolinks", "invoices", "clients", "detail", "editor", "settings", "insights", "linkdata"];
const TITLES: Record<string, string> = { home: "Home", links: "Link shortener", invoices: "Invoices", clients: "Invoices", insights: "Insights", editor: "Page", settings: "Settings", detail: "Invoices" };

/** Local only: /demo/dash/skeletons/editor shows a loading screen on its own, to compare it with the loaded screen. */
export default async function SkeletonPreview({ params }: { params: Promise<{ kind: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { kind } = await params;
  if (!KINDS.includes(kind as SkeletonKind)) notFound();
  return <DashSkeleton kind={kind as SkeletonKind} title={TITLES[kind] ?? "Loading"} tabs={kind === "clients" ? 2 : undefined} action={kind === "invoices" || kind === "clients"} back={kind === "linkdata" ? "Link shortener" : undefined} />;
}
