import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotForm } from "@/components/auth/forms";

export const metadata = { title: "Forgot password" };

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  const { expired } = await searchParams;
  return (
    <AuthShell title="Forgot your password?" sub="We'll email you a link to set a new one."
      topLink={{ text: "Remembered it?", label: "Log in", href: "/login" }}>
      <Link href="/login" className="-mt-3 mb-2 inline-flex items-center gap-1.5 py-3 text-[13px] font-medium text-muted"><ArrowLeft size={15} /> Back to log in</Link>
      {expired && <p role="alert" className="mb-4 rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">That reset link has run out or was already used. Ask for a new one below.</p>}
      <ForgotForm />
    </AuthShell>
  );
}
