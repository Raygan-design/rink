import { AuthShell } from "@/components/auth/AuthShell";
import { safeNext } from "@/lib/safe-next";

export const metadata = { title: "Continue", robots: { index: false } };
export const dynamic = "force-dynamic";

const button = "inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-white";

/**
 * Where a password reset link lands. Opening it only shows this page; the one-time link is used when the person
 * presses Continue (a POST to /auth/confirm). Mail apps and spam scanners open every link in an email to check it,
 * and without this step they would use up the link before the person gets to it.
 */
export default async function ContinuePage({ searchParams }: { searchParams: Promise<{ token_hash?: string; type?: string; next?: string }> }) {
  const q = await searchParams;
  const token = (q.token_hash ?? "").slice(0, 300);
  if (q.type !== "recovery" || !token) {
    return (
      <AuthShell title="This link doesn't work" sub="It may be mistyped or cut short. Ask for a new one.">
        <a href="/forgot-password" className={button}>Ask for a new link</a>
      </AuthShell>
    );
  }
  const next = safeNext(q.next ?? "", "");
  return (
    <AuthShell title="Set a new password" sub="Press the button to carry on and choose a new password.">
      <form action="/auth/confirm" method="post" className="space-y-4">
        <input type="hidden" name="token_hash" value={token} />
        <input type="hidden" name="type" value="recovery" />
        {next && <input type="hidden" name="next" value={next} />}
        <button type="submit" className={button}>Continue</button>
        <p className="text-[13px] text-muted">The link works once, for 10 minutes.</p>
      </form>
    </AuthShell>
  );
}
