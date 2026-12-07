import { AuthShell } from "@/components/auth/AuthShell";
import { safeNext } from "@/lib/safe-next";
import { LinkDone } from "@/components/auth/LinkDone";

export const metadata = { title: "One moment" };

/**
 * Every email link ends here (through /auth/callback): it saves the login the
 * link brought, then moves on (Settings after an email change, a new password
 * after a reset, setup after sign-up), or says plainly what went wrong.
 */
export default async function LinkDonePage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; error_description?: string; message?: string }> }) {
  const q = await searchParams;
  const raw = q.next ?? "/dashboard";
  const next = safeNext(raw);
  return (
    <AuthShell>
      <LinkDone next={next} queryError={q.error_description ?? q.error} queryMessage={q.message} />
    </AuthShell>
  );
}
