import { notFound } from "next/navigation";
import { PublicPage } from "@/components/public/PublicPage";
import { demoBlocks, demoPage } from "@/lib/demo";
import type { Layout } from "@/lib/types";

export const metadata = { title: "Demo page" };

export default async function Demo({ params }: { params: Promise<{ layout: string }> }) {
  const { layout } = await params;
  if (!["list", "bento", "featured"].includes(layout)) notFound();
  return <PublicPage page={demoPage(layout as Layout)} blocks={demoBlocks()} />;
}
