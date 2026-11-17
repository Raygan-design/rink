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
      </div>
    </AuthShell>
  );
}
