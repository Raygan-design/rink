import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { PublicPage } from "@/components/public/PublicPage";
import { loadPublicPage } from "@/lib/public";
import { applyRules } from "@/lib/smart";
import { logView, requestMeta } from "@/lib/track";
import { currentVisitor } from "@/lib/visitor";

type Params = Promise<{ username: string }>;
type Search = Promise<{ ref?: string; utm_source?: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { username } = await params;
  const data = await loadPublicPage(username);
  if (!data) return { title: "Page not found" };
  return { title: data.page.display_name || `@${data.page.username}`, description: data.page.bio || undefined };
}

export default async function Public({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { username } = await params;
  const q = await searchParams;
  const data = await loadPublicPage(username);
  if (!data) notFound();
  const meta = requestMeta(await headers(), null);
  after(() => logView(data.page.id, meta));
  const visitor = await currentVisitor(data.page.id, { ref: q.ref ?? q.utm_source });
  const smart = applyRules(data.page.smart_rules, visitor, data.blocks);
  return <PublicPage page={data.page} blocks={smart.blocks} greeting={smart.greeting} greetingStyle={smart.greetingStyle} />;
}
