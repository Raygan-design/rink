import Link from "next/link";
import { ChevronRight, Sparkles } from "lucide-react";
import { BrandTile } from "@/components/BrandIcon";
import { CopyButton } from "@/components/CopyButton";
import { ShareButton } from "@/components/ShareButton";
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
  const steps = [
    { k: "instagram", title: "Add it to your Instagram bio", body: "Copy the link, then Edit profile → Links in Instagram.", copy: pageUrl(page.username, "ig") },
    { k: "whatsapp", title: "Post it on your WhatsApp status", body: "Opens WhatsApp with your link ready to send.", href: `https://wa.me/?text=${encodeURIComponent(`Find everything I do here: ${url}`)}` },
    { k: "tiktok", title: "Add it to your TikTok bio", body: "Copy the link, then Edit profile → Website in TikTok.", copy: pageUrl(page.username, "tt") },
  ];
  return (
    <main className="min-h-dvh bg-ink px-5 py-10 text-white md:py-16">
      <div className="mx-auto grid max-w-5xl items-center gap-12 md:grid-cols-[320px_1fr]">
        <div className="mx-auto hidden w-[300px] overflow-hidden rounded-[42px] border-8 border-[#2A2926] md:block">
          <div className="h-[600px] overflow-hidden rounded-[34px]">
            <PublicPage page={{ id: page.id, username: page.username, display_name: page.display_name, bio: page.bio, avatar_url: page.avatar_url, layout: page.layout, theme: page.theme, socials: page.socials ?? [] }} blocks={blocks} preview />
          </div>
        </div>
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-[13px] font-semibold"><Sparkles size={14} /> You are live</span>
          <h1 className="mt-5 font-display text-4xl font-bold leading-[1.08] md:text-5xl">Your page is ready. Now put it where people will see it.</h1>
          <div className="mt-6 flex items-center gap-2 rounded-2xl bg-white/[0.08] py-2.5 pl-4 pr-2.5">
            <a href={url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate font-display text-xl font-bold hover:underline">{shown}</a>
            <CopyButton text={url} label="Copy" className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-white" />
          </div>
          <p className="mb-2.5 mt-7 text-[13px] font-semibold text-white/50">Do these next</p>
          <ul className="space-y-2.5">
            {steps.map((s) => (
              <li key={s.k} className="flex items-center gap-3.5 rounded-2xl bg-white/[0.06] p-3.5">
                <BrandTile k={s.k} size={38} />
                <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold">{s.title}</span><span className="block text-xs text-white/55">{s.body}</span></span>
                {s.copy
                  ? <CopyButton text={s.copy} label="Copy link" className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-ink" />
                  : <a href={s.href} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white px-3 py-2 text-[13px] font-semibold text-ink">Open <ChevronRight size={14} /></a>}
              </li>
            ))}
          </ul>
          <p className="mt-2.5 text-xs text-white/45">Each of these links counts its own visits, so you can see which place brings people (under Links → Where you share).</p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link href="/dashboard/editor" className="rounded-xl bg-white px-5 py-3 text-[15px] font-semibold text-ink">Keep editing my page</Link>
            <ShareButton url={url} name={name} kind="onDark" label="QR code and sharing" qr />
          </div>
        </div>
      </div>
    </main>
  );
}
