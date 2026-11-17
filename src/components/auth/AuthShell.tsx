import Link from "next/link";
import { Logo } from "@/components/Logo";
import { PublicPage } from "@/components/public/PublicPage";
import { demoBlocks, demoPage } from "@/lib/demo";

export function AuthShell({
  title, sub, children, topLink,
}: {
  title: string; sub?: string; children: React.ReactNode;
  topLink?: { text: string; label: string; href: string };
}) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center">
          <Logo />
          {topLink && (
            <p className="ml-auto text-[13px] text-muted">
              {topLink.text} <Link href={topLink.href} className="font-semibold text-accent">{topLink.label}</Link>
            </p>
          )}
        </div>
        <div className="mx-auto my-auto w-full max-w-[420px] py-10">
          <h1 className="font-display text-4xl font-bold leading-tight">{title}</h1>
          {sub && <p className="mt-2 mb-7 text-[15px] text-muted">{sub}</p>}
          {children}
        </div>
      </div>
      <aside className="relative hidden items-center justify-center overflow-hidden bg-gradient-to-br from-[#FFE9E3] to-[#FFB36B] lg:flex">
        <div className="w-[330px] overflow-hidden rounded-[44px] border-8 border-ink bg-ink shadow-2xl">
          <div className="h-[640px] overflow-hidden rounded-[36px]">
            <PublicPage page={demoPage("bento")} blocks={demoBlocks()} preview />
          </div>
        </div>
      </aside>
    </main>
  );
}
