import type { Metadata } from "next";
import { StopForm } from "./StopForm";
import { stopTokenOk } from "@/lib/stop-token";

export const metadata: Metadata = { title: "Stop reminders", robots: { index: false, follow: false } };

/** Opened from the link at the bottom of an invoice reminder email. It asks first, so a mail app checking links can't stop anything. */
export default async function Stop({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ t?: string }> }) {
  const [{ slug }, { t }] = await Promise.all([params, searchParams]);
  const ok = typeof t === "string" && stopTokenOk(slug, t);
  return (
    <main className="mx-auto flex min-h-dvh max-w-[460px] flex-col justify-center gap-4 px-5 py-10">
      <h1 className="font-display text-2xl font-bold">Stop reminders</h1>
      {ok ? <StopForm slug={slug} token={t as string} /> : <p className="text-[15px] leading-6 text-muted">This link doesn’t work any more. If you keep getting reminders you don’t want, reply to the person who sent you the invoice.</p>}
    </main>
  );
}
