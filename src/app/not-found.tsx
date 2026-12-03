import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { LinkButton } from "@/components/ui";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-sm text-center">
        <Logo className="mb-8" />
        <h1 className="font-display text-4xl font-bold">This page doesn&apos;t exist</h1>
        <p className="mt-2 text-muted">The link may be wrong, or the name isn&apos;t taken yet.</p>
        <LinkButton href="/signup" kind="accent" className="mt-6">Claim it on {BRAND.displayName}</LinkButton>
      </div>
    </main>
  );
}
