import { checkUsername } from "@/app/onboarding/actions";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignupPanel } from "@/components/auth/forms";
import { KeepClaim } from "@/components/landing/KeepClaim";
import { BRAND } from "@/lib/brand";

export const metadata = { title: "Create your page" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ claim?: string }> }) {
  const raw = ((await searchParams).claim ?? "").toLowerCase();
  const wanted = /^[a-z0-9._-]{3,30}$/.test(raw) ? raw : "";
  // check again here: the name may have been taken since, or the link shared around
  const check = wanted ? await checkUsername(wanted) : null;
  const free = check?.ok ?? false;
  // "reserved" (like admin) is not the same as taken by someone
  const reserved = !!check && !check.ok && /reserved/i.test(check.reason ?? "");
  const claim = free ? wanted : "";
  return (
    <AuthShell mode="signup" claim={claim || undefined}>
      {claim && <KeepClaim name={claim} />}
      {wanted && !free && (
        <p className="mb-5 rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm text-danger">
          <b className="font-semibold">{BRAND.host}/{wanted}</b> {reserved ? "is reserved, so nobody can use it." : "is already taken."} Create your account and you can pick another name in the next step.
        </p>
      )}
      <SignupPanel claim={claim || undefined} host={BRAND.host} />
    </AuthShell>
  );
}
