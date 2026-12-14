import { checkUsername } from "@/app/onboarding/actions";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignupPanel } from "@/components/auth/forms";
import { SupportLine } from "@/components/auth/SupportLine";
import { KeepPlan } from "@/components/auth/KeepPlan";
import { KeepClaim } from "@/components/landing/KeepClaim";
import { AlreadyLoggedIn } from "@/components/auth/AlreadyLoggedIn";
import { createClient } from "@/lib/supabase/server";
import { BRAND } from "@/lib/brand";
import { SUPPORT_FROM } from "@/lib/support";

export const metadata = { title: "Create your page" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ claim?: string | string[]; plan?: string | string[]; billing?: string | string[]; error?: string | string[] }> }) {
  const sp = await searchParams;
  const first = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v) ?? "";
  const raw = first(sp.claim).toLowerCase();
  const plan = first(sp.plan) === "starter" || first(sp.plan) === "pro" ? (first(sp.plan) as "starter" | "pro") : null;
  const billing = first(sp.billing) === "yearly" ? "yearly" : "monthly";
  const wanted = /^[a-z0-9._-]{3,30}$/.test(raw) ? raw : "";
  // check again here: the name may have been taken since, or the link shared around
  const check = wanted ? await checkUsername(wanted) : null;
  const free = check?.ok ?? false;
  // "reserved" (like admin) is not the same as taken by someone
  const reserved = !!check && !check.ok && /reserved/i.test(check.reason ?? "");
  const claim = free ? wanted : "";
  // already logged in (the middleware lets a visitor with a picked name through): say so, and offer the choice
  if (wanted) {
    // if the check itself fails, carry on with the normal sign-up form
    const email = await (async () => { try { return (await (await createClient()).auth.getUser()).data.user?.email ?? null; } catch { return null; } })();
    if (email) {
      return (
        <AuthShell>
          <AlreadyLoggedIn email={email} host={BRAND.host} name={free ? wanted : undefined} />
        </AuthShell>
      );
    }
  }
  return (
    <AuthShell mode="signup" claim={claim || undefined}>
      {claim && <KeepClaim name={claim} />}
      {first(sp.error) === "cancelled" && <p role="alert" className="mb-4 rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">Google sign-in was cancelled. You can try again whenever you like.</p>}
      {plan && (
        <>
          <KeepPlan plan={plan} billing={billing} />
          <p className="mb-5 rounded-xl bg-subtle px-4 py-3 text-sm text-ink">You picked <b className="font-semibold capitalize">{plan}</b> ({billing}). Create your account, then you can finish choosing it. You can change plan any time.</p>
        </>
      )}
      {wanted && !free && (
        <p className="mb-5 rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm text-danger">
          <b className="font-semibold">{BRAND.host}/{wanted}</b> {reserved ? "is reserved, so nobody can use it." : "is already taken."} Create your account and you can pick another name in the next step.
        </p>
      )}
      <SignupPanel claim={claim || undefined} host={BRAND.host} plan={plan ? `${plan}:${billing}` : undefined} />
      <SupportLine lead="Having trouble signing up?" subject={SUPPORT_FROM.signup.subject} body={SUPPORT_FROM.signup.body} />
    </AuthShell>
  );
}
