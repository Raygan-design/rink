import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { DashPage } from "@/components/dashboard/DashPage";
import { NewForm } from "@/components/forms/NewForm";

export const metadata = { title: "New form" };

export default function NewFormPage() {
  return (
    <DashPage title={<><Link href="/dashboard/forms" className="mr-3 flex items-center gap-1 font-sans text-[13px] font-medium text-muted hover:text-ink"><ChevronLeft size={16} /> Forms</Link>New form</>}>
      <NewForm />
    </DashPage>
  );
}
