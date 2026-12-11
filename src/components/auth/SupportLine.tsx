import { supportMailto } from "@/lib/support";

/**
 * "Having trouble? Contact support" under a form. Opens the person's own email app with a message to support
 * already started (the subject says which screen they were on). Nothing is sent until they press send.
 */
export function SupportLine({ lead = "Having trouble?", subject, body }: { lead?: string; subject: string; body: string }) {
  return (
    <p className="mt-6 text-center text-[13px] text-muted">
      {lead}{" "}
      <a href={supportMailto(subject, body)} className="-my-3 inline-block py-3 font-semibold text-ink underline">Contact support</a>
    </p>
  );
}
