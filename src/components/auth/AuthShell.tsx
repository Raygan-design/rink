import Link from "next/link";
import { Logo } from "@/components/Logo";
import { PublicPage } from "@/components/public/PublicPage";
import { authSample } from "@/lib/demo";
import { cx } from "@/lib/utils";

/**
 * The frame around sign up, log in and password screens: the form on the
 * left (full width on a phone), a live page preview on the right from lg up.
 */
export function AuthShell({
  title, sub, children, topLink, mode, claim,
}: {
  title?: string; sub?: string; children: React.ReactNode;
  topLink?: { text: string; label: string; href: string };
  /** shows the Create account | Log in switch above the form */
  mode?: "signup" | "login";
  /** a name picked on the landing page, kept when switching between the two */
  claim?: string;
}) {
  const sample = authSample();
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex min-w-0 flex-col px-5 py-5 sm:px-12 sm:py-8">
        <div className="flex items-center gap-3">
          <Logo />
          {topLink && (
            <p className="ml-auto text-right text-[13px] text-muted">
              {topLink.text} <Link href={topLink.href} className="-my-3 inline-block py-3 font-semibold text-accent">{topLink.label}</Link>
            </p>
          )}
        </div>
        {/* top-aligned on a phone, so the form doesn't jump when the keyboard opens */}
        <div className="mx-auto w-full max-w-[420px] pb-6 pt-7 sm:my-auto sm:py-10">
          {mode && <AuthSwitch mode={mode} claim={claim} />}
          {title && <h1 className="font-display text-[30px] font-bold leading-[1.15] sm:text-4xl">{title}</h1>}
          {sub && <p className="mb-7 mt-2 text-[15px] text-muted">{sub}</p>}
          {children}
        </div>
      </div>
      <aside className="relative hidden items-center justify-center overflow-hidden bg-gradient-to-br from-[#FFF1EC] to-[#FFB36B] lg:flex">
        {/* a 390-wide page shrunk into a 310 phone, as in Figma E0 */}
        <div className="w-[310px] overflow-hidden rounded-[44px] border-8 border-ink bg-ink shadow-2xl">
          <div className="h-[838px] w-[390px] overflow-hidden rounded-[48px] [zoom:0.7538]">
            <PublicPage page={sample.page} blocks={sample.blocks} greeting={sample.greeting} preview />
          </div>
        </div>
      </aside>
    </main>
  );
}

/** Two tabs, so anyone who lands on the wrong one can switch in one tap. */
export function AuthSwitch({ mode, claim }: { mode: "signup" | "login"; claim?: string }) {
  const q = claim ? `?claim=${encodeURIComponent(claim)}` : "";
  const tab = (on: boolean) => cx("flex-1 rounded-full py-2.5 text-center text-sm font-semibold transition",
    on ? "bg-surface text-ink shadow-[0_1px_3px_rgba(0,0,0,0.08)]" : "text-muted hover:text-ink");
  return (
    <nav aria-label="Create account or log in" className="mb-7 flex gap-1 rounded-full bg-[#F2F4F7] p-1">
      <Link href={`/signup${q}`} aria-current={mode === "signup" ? "page" : undefined} className={tab(mode === "signup")}>Create account</Link>
      <Link href={`/login${q}`} aria-current={mode === "login" ? "page" : undefined} className={tab(mode === "login")}>Log in</Link>
    </nav>
  );
}
