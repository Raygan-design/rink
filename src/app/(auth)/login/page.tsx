import { AuthShell } from "@/components/auth/AuthShell";
import { Divider, GoogleButton, LoginForm } from "@/components/auth/forms";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <AuthShell title="Welcome back" sub="Log in to see how your links are doing."
      topLink={{ text: "New here?", label: "Sign up", href: "/signup" }}>
      {error === "link" && <p className="mb-4 rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">That link has expired. Please try again.</p>}
      {error === "google" && <p className="mb-4 rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">Google sign-in isn&apos;t switched on yet. Use your email and password for now.</p>}
      <div className="space-y-4">
        <GoogleButton />
        <Divider>or with email</Divider>
        <LoginForm next={next} />
      </div>
    </AuthShell>
  );
}
