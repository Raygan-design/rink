import Link from "next/link";
import { notFound } from "next/navigation";
import { Ban, Clock, Link2Off } from "lucide-react";
import { BRAND } from "@/lib/brand";

const STATES = {
  "not-found": { icon: Link2Off, title: "This link doesn't exist", body: "It may have been typed wrong, or the owner deleted it." },
  paused: { icon: Ban, title: "This link is paused", body: "The owner has turned it off for now. Try again later." },
  expired: { icon: Clock, title: "This link has expired", body: "It was only open for a limited time." },
} as const;

export default async function LinkState({ params }: { params: Promise<{ state: string }> }) {
  const { state } = await params;
  const s = STATES[state as keyof typeof STATES];
  if (!s) notFound();
  const Icon = s.icon;
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-sm text-center">
        <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-full bg-accent-soft text-accent"><Icon size={28} /></div>
        <h1 className="font-display text-3xl font-bold">{s.title}</h1>
        <p className="mt-2 text-muted">{s.body}</p>
        <Link href="/" className="mt-6 inline-block rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-white">Make your own page on {BRAND.displayName}</Link>
      </div>
    </main>
  );
}
