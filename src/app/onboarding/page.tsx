import { redirect } from "next/navigation";
import { OnboardingFlow } from "@/components/onboarding/OnboardingFlow";
import { SetupNotice } from "@/components/SetupNotice";
import { createClient, hasSupabase } from "@/lib/supabase/server";

export const metadata = { title: "Set up your page" };
// Depends on the logged-in user and env keys, so it must never be prerendered.
export const dynamic = "force-dynamic";

export default async function Onboarding() {
  if (!hasSupabase()) return <SetupNotice />;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  const { data: page } = await supabase.from("pages").select("id").eq("owner", data.user.id).maybeSingle();
  if (page) redirect("/dashboard");
  const meta = data.user.user_metadata as { full_name?: string; name?: string };
  return <OnboardingFlow defaultName={meta.full_name ?? meta.name ?? ""} />;
}
