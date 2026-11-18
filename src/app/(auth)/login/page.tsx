import { AuthShell } from "@/components/auth/AuthShell";
import { Divider, GoogleButton, LoginForm } from "@/components/auth/forms";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; claim?: string }> }) {
  const { next, error, claim: raw } = await searchParams;
  const claim = /^[a-z0-9._-]{3,30}$/.test(raw ?? "") ? raw : undefined;
  return (
    <AuthShell mode="login" claim={claim} title="Welcome back" sub="Log in to see how your links are doing.">
      {error === "link" && <p className="mb-4 rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">That link has expired. Please try again.</p>}
      {error === "google" && <p className="mb-4 rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">Google sign-in isn&apos;t switched on yet. Use your email and password for now.</p>}
      <div className="space-y-4">
        <GoogleButton />
        <Divider>or with email</Divider>
        <LoginForm next={next} />
      </div>
    </AuthShell>
  );
}
