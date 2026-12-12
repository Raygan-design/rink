import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { SupportLine } from "@/components/auth/SupportLine";
import { deletionStillWaiting, findAlert } from "@/lib/not-me";
import { maskEmail } from "@/lib/mask";
import { alertSubject } from "@/lib/security-alert";
import { reportNotMe } from "./actions";

export const metadata = { title: "It wasn't me", robots: { index: false } };
export const dynamic = "force-dynamic";

const primary = "inline-flex min-h-12 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-white";
const danger = "inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#C9261A] px-5 text-sm font-semibold text-white";

/**
 * Where the red "It wasn't me" button in a security email lands. No log in needed: the link has a random id and
 * works for 7 days. Opening it changes nothing (mail apps open links to scan them); the person confirms with one button,
 * and only then does our team get one email. Pressing again shows the same thanks page and sends nothing more.
 */
export default async function NotMePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = await findAlert(id);

  if (found.state !== "ok") {
    return (
      <AuthShell title={found.state === "expired" ? "This link has expired" : "This link doesn't work"}
        sub={found.state === "expired" ? "The button in an email works for 7 days." : "It may be mistyped, or it was not made by Rink."}>
        <SupportLine subject="Help with my Rink account" body="Hi Rink support, I pressed It wasn't me in a Rink email but the link did not work." />
      </AuthShell>
    );
  }

  const a = found.alert;
  const subject = alertSubject(a.kind);
  const stopping = a.kind === "account_deletion_scheduled";
  // after an email change, a reset link would go to the new address, so the password step is left out and we write to the old one
  const emailMoved = a.kind === "email_changed";

  if (!a.reportedAt) {
    return (
      <AuthShell title="Was this not you?" sub={`You are telling us about this email: “${subject}”.`}>
        <form action={reportNotMe} className="space-y-4">
          <input type="hidden" name="id" value={a.id} />
          <p className="text-[15px] text-muted">{stopping ? "We will stop the deletion and bring your page back, and let our team know." : "We will let our team know, and show you how to keep your account safe."}</p>
          <button type="submit" className={danger}>Yes, it wasn&apos;t me</button>
          <p className="text-[13px] text-muted">If it was you, you don&apos;t need to do anything. You can close this page.</p>
        </form>
      </AuthShell>
    );
  }

  // the email was about an earlier deletion request, and a newer one is waiting: that one is not stopped
  if (stopping && (await deletionStillWaiting(a.userId))) {
    return (
      <AuthShell title="Your account is still set to be deleted"
        sub="This email was about an earlier request. A newer request was made after it, so we did not stop that one. We have let our team know.">
        <p className="mb-4 text-[15px] text-muted">If you did not ask for it, log in and press <b className="font-semibold text-ink">Keep my account</b> to stop it, then change your password.</p>
        <Link href="/login" className={primary}>Log in</Link>
        <p className="mt-4 text-[13px] text-muted">Our team has been told already.</p>
      </AuthShell>
    );
  }

  const steps: { title: string; text: string }[] = emailMoved ? [] : [
    { title: "Change your password", text: "So the person who got in cannot log in again. This also logs out every other device." },
    { title: "Turn on two-step login", text: "After you log in, go to Settings, then Account, then Two-step login. A code from your phone is needed from then on." },
  ];
  return (
    <AuthShell title={stopping ? "Your deletion is stopped" : "Thanks for telling us"}
      sub={stopping ? "Your page is back. We have let our team know and we will look into it."
        : emailMoved ? `We have let our team know. We will look into this and write to you at ${maskEmail(a.sentTo)}.`
        : "We have let our team know and we will look into it. While you wait, here is how to keep your account safe."}>
      {steps.length > 0 && (
        <ol className="mb-5 space-y-2.5">
          {steps.map((s, i) => (
            <li key={s.title} className="flex gap-3 rounded-xl bg-[#F5F5F5] p-3.5">
              <span aria-hidden className="mt-0.5 flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-ink text-[13px] font-bold text-white">{i + 1}</span>
              <span><span className="block text-[15px] font-semibold">{s.title}</span><span className="block text-[13px] text-muted">{s.text}</span></span>
            </li>
          ))}
        </ol>
      )}
      {steps.length > 0 && <Link href="/forgot-password" className={primary}>Change my password</Link>}
      <p className="mt-4 text-[13px] text-muted">Our team has been told already. You do not need to write to us.</p>
    </AuthShell>
  );
}
