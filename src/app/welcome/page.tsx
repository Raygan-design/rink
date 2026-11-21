import { Sparkles } from "lucide-react";
import { QrDownload, WelcomeGuide, type WelcomeStep } from "@/components/onboarding/WelcomeSteps";
import { PublicPage } from "@/components/public/PublicPage";
import { pageUrl } from "@/lib/brand";
import { requirePage } from "@/lib/session";
import type { BlockRow } from "@/lib/types";

export const metadata = { title: "You are live" };
export const dynamic = "force-dynamic";

/** Right after onboarding: celebrate, then the three things that get a first click. */
export default async function Welcome() {
  const { supabase, page } = await requirePage();
  const { data } = await supabase.from("blocks").select("*, link:links(slug,destination,title)").eq("page_id", page.id).order("position");
  const blocks = (data ?? []) as unknown as BlockRow[];
  const url = pageUrl(page.username);
  const shown = url.replace(/^https?:\/\//, "");
  const name = page.display_name || page.username;
  const steps: WelcomeStep[] = [
    { k: "instagram", title: "Add it to your Instagram bio", body: "We copy your Instagram link and show you where to paste it", copy: pageUrl(page.username, "ig"), where: "In Instagram: Edit profile → Links." },
    { k: "whatsapp", title: "Post it on your WhatsApp status", body: "Opens WhatsApp with a ready message", href: `https://wa.me/?text=${encodeURIComponent(`Find everything I do here: ${url}`)}` },
    { k: "tiktok", title: "Add it to your TikTok bio", body: "Copies your TikTok link", copy: pageUrl(page.username, "tt"), where: "In TikTok: Edit profile → Website." },
  ];
  return (
    <main className="min-h-dvh bg-ink px-5 py-10 text-white md:py-16">
      <div className="mx-auto grid max-w-5xl items-center gap-12 md:grid-cols-[320px_1fr]">
        {/* the page itself, 390 wide shrunk to 282, no phone frame (Figma E4) */}
        <div className="rise mx-auto hidden w-[282px] overflow-hidden rounded-[34px] md:block" style={{ animationDelay: "200ms" }}>
          <div className="h-[805px] w-[390px] overflow-hidden [zoom:0.7231]">
            <PublicPage page={{ id: page.id, username: page.username, display_name: page.display_name, bio: page.bio, avatar_url: page.avatar_url, layout: page.layout, theme: page.theme, socials: page.socials ?? [] }} blocks={blocks} preview />
          </div>
        </div>
        <div>
          <span className="rise pop inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-[13px] font-semibold"><Sparkles size={14} /> You are live</span>
          <h1 className="rise mt-5 font-display text-4xl font-bold leading-[1.08] md:text-5xl" style={{ animationDelay: "120ms" }}>Your page is ready. Now put it where people will see it.</h1>
          <WelcomeGuide url={url} shown={shown} steps={steps} editHref="/dashboard/editor" qr={<QrDownload url={url} name={name} />} />
        </div>
      </div>
    </main>
  );
}
