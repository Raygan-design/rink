import { AuthShell } from "@/components/auth/AuthShell";
import { Divider, GoogleButton, SignupForm } from "@/components/auth/forms";
import { KeepClaim } from "@/components/landing/KeepClaim";
import { BRAND } from "@/lib/brand";

export const metadata = { title: "Create your page" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ claim?: string }> }) {
  const raw = (await searchParams).claim ?? "";
  const claim = /^[a-z0-9._-]{3,30}$/.test(raw) ? raw : "";
  return (
    <AuthShell title="Make a page that feels like you" sub="Free forever. Links, short links and click tracking."
      topLink={{ text: "Already have an account?", label: "Log in", href: "/login" }}>
      <div className="space-y-4">
        {claim && <KeepClaim name={claim} />}
        {claim && <p className="rounded-xl bg-accent-soft px-4 py-3 text-sm"><b className="font-semibold">{BRAND.host}/{claim}</b> is the name you picked. We fill it in for you after you sign up.</p>}
        <GoogleButton />
        <Divider>or with email</Divider>
        <SignupForm />
      </div>
    </AuthShell>
  );
}
