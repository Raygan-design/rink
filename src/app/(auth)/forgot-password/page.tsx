import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotForm } from "@/components/auth/forms";

export const metadata = { title: "Forgot password" };

export default function ForgotPage() {
  return (
    <AuthShell title="Forgot your password?" sub="Enter your email and we'll send you a link to set a new one."
      topLink={{ text: "Remembered it?", label: "Log in", href: "/login" }}>
      <Link href="/login" className="mb-5 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted"><ArrowLeft size={15} /> Back to log in</Link>
      <ForgotForm />
    </AuthShell>
  );
}
