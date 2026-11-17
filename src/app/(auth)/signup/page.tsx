import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { Divider, GoogleButton, SignupForm } from "@/components/auth/forms";

export const metadata = { title: "Create your page" };

export default function SignupPage() {
  return (
    <AuthShell title="Make a page that feels like you" sub="Free forever. Links, short links and click tracking."
      topLink={{ text: "Already have an account?", label: "Log in", href: "/login" }}>
      <div className="space-y-4">
        <GoogleButton />
        <Divider>or with email</Divider>
        <SignupForm />
        <p className="text-center text-xs text-muted">By creating an account you agree to our <Link href="/terms" className="font-semibold underline">Terms</Link> and <Link href="/privacy" className="font-semibold underline">Privacy</Link>.</p>
      </div>
    </AuthShell>
  );
}
