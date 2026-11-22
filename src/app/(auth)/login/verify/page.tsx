import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { TwoStepLoginForm } from "@/components/auth/forms";
import { createClient, hasSupabase } from "@/lib/supabase/server";

export const metadata = { title: "Your code" };

/** Step two of logging in, only for accounts with two-step login on. */
export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const raw = (await searchParams).next ?? "";
  const next = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/dashboard";
  if (!hasSupabase()) redirect("/login");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  // nothing to check (no authenticator, or already checked): carry on
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel === "aal2" || aal?.nextLevel !== "aal2") redirect(next);
  return (
    <AuthShell title="Type your code" sub="Open your authenticator app and type the 6 numbers for Rink.">
      <TwoStepLoginForm next={next} />
    </AuthShell>
  );
}
