import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { PublicPage } from "@/components/public/PublicPage";
import { loadPublicPage } from "@/lib/public";
import { logView, requestMeta } from "@/lib/track";

type Params = Promise<{ username: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { username } = await params;
  const data = await loadPublicPage(username);
  if (!data) return { title: "Page not found" };
  return { title: data.page.display_name || `@${data.page.username}`, description: data.page.bio || undefined };
}

export default async function Public({ params }: { params: Params }) {
  const { username } = await params;
  const data = await loadPublicPage(username);
  if (!data) notFound();
  const meta = requestMeta(await headers(), null);
  after(() => logView(data.page.id, meta));
  return <PublicPage page={data.page} blocks={data.blocks} />;
}
