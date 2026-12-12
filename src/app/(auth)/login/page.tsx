import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { Divider, GoogleButton, LoginForm } from "@/components/auth/forms";
import { SupportLine } from "@/components/auth/SupportLine";
import { SUPPORT_FROM } from "@/lib/support";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; claim?: string }> }) {
  const { next, error, claim: raw } = await searchParams;
  const claim = /^[a-z0-9._-]{3,30}$/.test(raw ?? "") ? raw : undefined;
  return (
    <AuthShell mode="login" claim={claim} title="Welcome back" sub="Log in to see how your links are doing.">
      {error === "expired" && <p role="status" className="mb-4 rounded-xl bg-accent-soft px-3.5 py-2.5 text-sm font-medium text-ink">Please log in again to carry on. If you were editing, the last change you made may not have saved.</p>}
      {error === "link" && <div role="alert" className="mb-4 rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">
        <p>That link has expired or was already used. Links work once, for 10 minutes.</p>
        <Link href="/forgot-password" className="mt-2 inline-flex min-h-11 items-center rounded-lg bg-surface px-4 text-sm font-semibold text-ink">Forgot password?</Link>
      </div>}
      {error === "cancelled" && <p role="alert" className="mb-4 rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">Google sign-in was cancelled. You can try again whenever you like.</p>}
      {error === "google" && <p role="alert" className="mb-4 rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">Google sign-in didn&apos;t work. Try again, or use your email and password.</p>}
      <div className="space-y-4">
        <GoogleButton claim={claim} next={next} />
        <Divider>or with email</Divider>
        <LoginForm next={next} />
      </div>
      <SupportLine lead="Having trouble logging in?" subject={SUPPORT_FROM.login.subject} body={SUPPORT_FROM.login.body} />
    </AuthShell>
  );
}
