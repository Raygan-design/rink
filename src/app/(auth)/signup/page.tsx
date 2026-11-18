import { AuthShell } from "@/components/auth/AuthShell";
import { SignupPanel } from "@/components/auth/forms";
import { KeepClaim } from "@/components/landing/KeepClaim";
import { BRAND } from "@/lib/brand";

export const metadata = { title: "Create your page" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ claim?: string }> }) {
  const raw = ((await searchParams).claim ?? "").toLowerCase();
  const claim = /^[a-z0-9._-]{3,30}$/.test(raw) ? raw : "";
  return (
    <AuthShell mode="signup" claim={claim || undefined}>
      {claim && <KeepClaim name={claim} />}
      <SignupPanel claim={claim || undefined} host={BRAND.host} />
    </AuthShell>
  );
}
