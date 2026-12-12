import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotForm } from "@/components/auth/forms";
import { SUPPORT_EMAIL } from "@/components/legal/LegalPage";
import { SUPPORT_FROM, supportMailto } from "@/lib/support";

export const metadata = { title: "Forgot password" };

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  const { expired } = await searchParams;
  return (
    <AuthShell title="Forgot your password?" sub="We'll email you a link to set a new one."
      topLink={{ text: "Remembered it?", label: "Log in", href: "/login" }}>
      <Link href="/login" className="-mt-3 mb-2 inline-flex items-center gap-1.5 py-3 text-[13px] font-medium text-muted"><ArrowLeft size={15} /> Back to log in</Link>
      {expired && <p role="alert" className="mb-4 rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">That reset link has run out or was already used. Ask for a new one below.</p>}
      <ForgotForm />
      <p className="mt-6 rounded-xl bg-subtle px-4 py-3 text-[13px] leading-5 text-muted">
        <b className="font-semibold text-ink">Can&apos;t open that email any more?</b> Write to <a className="hit font-semibold text-ink underline" href={supportMailto(SUPPORT_FROM.forgot.subject, SUPPORT_FROM.forgot.body, SUPPORT_EMAIL)}>{SUPPORT_EMAIL}</a> and tell us your page name (rinkbio.com/yourname) and what you remember about the account. We will check it is you before we change anything.
      </p>
    </AuthShell>
  );
}
