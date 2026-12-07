import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetForm } from "@/components/auth/forms";
import { cameFromResetLink } from "@/lib/recovery";
import { createClient, getUser, hasSupabase } from "@/lib/supabase/server";

export const metadata = { title: "Set a new password" };
export const dynamic = "force-dynamic";

export default async function ResetPage() {
  // The reset link signs the person in first (see /auth/callback).
  if (hasSupabase()) {
    const user = await getUser();
    if (!user) redirect("/forgot-password?expired=1");
    // already signed in the normal way: changing the password needs the current one, in Settings
    if (!(await cameFromResetLink(await createClient()))) redirect("/dashboard/settings?tab=security&reset=1");
  }
  return (
    <AuthShell title="Set a new password" sub="Choose something you'll remember. At least 8 characters.">
      <ResetForm />
    </AuthShell>
  );
}
