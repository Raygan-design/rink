import type { Metadata } from "next";
import Link from "next/link";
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
        <div className="mt-6 flex flex-col items-center gap-2">
          <LinkButton href="/" kind="primary">Go home</LinkButton>
          <Link href="/signup" className="grid h-11 place-items-center px-4 text-sm font-semibold text-muted hover:text-ink">Claim it on {BRAND.displayName}</Link>
        </div>
      </div>
    </main>
  );
}
