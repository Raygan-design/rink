import { ensureCountry } from "@/lib/billing-server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DIAL_CODES } from "@/lib/blocks";
import { OnboardingFlow } from "@/components/onboarding/OnboardingFlow";
import { SetupNotice } from "@/components/SetupNotice";
import { createClient, hasSupabase } from "@/lib/supabase/server";

export const metadata = { title: "Set up your page" };
// Depends on the logged-in user and env keys, so it must never be prerendered.
export const dynamic = "force-dynamic";

export default async function Onboarding({ searchParams }: { searchParams: Promise<{ claim?: string | string[] }> }) {
  if (!hasSupabase()) return <SetupNotice />;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  const { data: page } = await supabase.from("pages").select("id").eq("owner", data.user.id).maybeSingle();
  if (page) redirect("/dashboard");
  const meta = data.user.user_metadata as { full_name?: string; name?: string; claim?: string };
  // the name picked on the landing page: from the Google link, or saved on the account at email sign-up
  const asked = (await searchParams).claim;
  const raw = ((Array.isArray(asked) ? asked[0] : asked) ?? meta.claim ?? "").toLowerCase();
  const claim = /^[a-z0-9._-]{3,30}$/.test(raw) ? raw : "";
  // phone numbers typed the local way (0801…) get the country code of where the person is signing up from
  // the country is saved now, from the same place, so Settings and invoices start with it
  await ensureCountry(data.user.id).catch(() => null);
  const cc = DIAL_CODES[((await headers()).get("x-vercel-ip-country") ?? "").toUpperCase()] ?? "233";
  return <OnboardingFlow defaultName={meta.full_name ?? meta.name ?? ""} defaultClaim={claim} cc={cc} />;
}
