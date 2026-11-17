import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetForm } from "@/components/auth/forms";
import { getUser, hasSupabase } from "@/lib/supabase/server";

export const metadata = { title: "Set a new password" };
export const dynamic = "force-dynamic";

export default async function ResetPage() {
  // The reset link signs the person in first (see /auth/callback).
  if (hasSupabase() && !(await getUser())) redirect("/forgot-password");
  return (
    <AuthShell title="Set a new password" sub="Choose something you'll remember. At least 8 characters.">
      <ResetForm />
    </AuthShell>
  );
}
