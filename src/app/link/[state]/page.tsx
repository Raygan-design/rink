import Link from "next/link";
import { notFound } from "next/navigation";
import { Ban, Clock, Link2Off, ShieldAlert } from "lucide-react";
import { BRAND } from "@/lib/brand";

const STATES = {
  "not-found": { icon: Link2Off, title: "This link doesn't exist", body: "It may have been typed wrong, or it may have been removed. Check the link with whoever sent it." },
  paused: { icon: Ban, title: "This link is paused", body: "The owner has turned it off for now. Try again later." },
  reported: { icon: ShieldAlert, title: "This link was paused", body: "This link was paused after reports. We are checking it. Please don’t open it for now. If someone you know sent it, ask them what it is before you trust it. If it’s yours, contact support." },
  blocked: { icon: ShieldAlert, title: "This link was blocked", body: "The website it points to has been used to harm people, so we stopped it to keep you safe. Please don’t try to open that website another way." },
  expired: { icon: Clock, title: "This link has expired", body: "It was only open for a limited time." },
} as const;

export async function generateMetadata({ params }: { params: Promise<{ state: string }> }) {
  const { state } = await params;
  const s = STATES[state as keyof typeof STATES];
  return { title: s ? s.title : "Link", robots: { index: false, follow: false } };
}

export default async function LinkState({ params, searchParams }: { params: Promise<{ state: string }>; searchParams: Promise<{ s?: string }> }) {
  const [{ state }, { s: ending }] = await Promise.all([params, searchParams]);
  const reportTo = typeof ending === "string" && /^[a-z0-9_-]{1,40}$/i.test(ending) ? `/report?link=${encodeURIComponent(ending.toLowerCase())}` : "/report";
  const s = STATES[state as keyof typeof STATES];
  if (!s) notFound();
  const Icon = s.icon;
  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <div className="max-w-sm text-center">
        <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-full bg-accent-soft text-accent"><Icon size={28} /></div>
        <h1 className="font-display text-3xl font-bold">{s.title}</h1>
        <p className="mt-2 text-muted">{s.body}</p>
        <Link href="/" className="mt-6 inline-flex min-h-[44px] items-center rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-white">Go to {BRAND.displayName}</Link>
        <p className="mt-4 text-sm text-muted [overflow-wrap:anywhere]">Think a link is a scam? <Link href={reportTo} className="font-semibold text-ink underline">Report it</Link>.</p>
      </div>
    </main>
  );
}
