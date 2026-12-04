import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotForm } from "@/components/auth/forms";

export const metadata = { title: "Forgot password" };

export default function ForgotPage() {
  return (
    <AuthShell title="Forgot your password?" sub="We'll email you a link to set a new one."
      topLink={{ text: "Remembered it?", label: "Log in", href: "/login" }}>
      <Link href="/login" className="-mt-3 mb-2 inline-flex items-center gap-1.5 py-3 text-[13px] font-medium text-muted"><ArrowLeft size={15} /> Back to log in</Link>
      <ForgotForm />
    </AuthShell>
  );
}
