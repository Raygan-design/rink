import type { Metadata } from "next";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "Invoice not found", robots: { index: false } };

/** A wrong, old or removed invoice link: say what happened to the client, not a sign-up pitch. */
export default function InvoiceNotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <div className="max-w-sm text-center">
        <Logo className="mb-8" />
        <h1 className="font-display text-3xl font-bold">This invoice link doesn&apos;t work</h1>
        <p className="mt-3 text-muted">The link may be wrong, or the invoice was taken down. Please ask the person who sent it for a new link.</p>
      </div>
    </main>
  );
}
