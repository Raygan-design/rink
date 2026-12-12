"use client";

import { useFormStatus } from "react-dom";
import { cx } from "@/lib/utils";

/** A submit button that turns off and says what is happening while its form is being sent, so a second tap cannot send it twice. Must sit inside the form. */
export function SubmitButton({ children, pendingText = "Saving…", className }: { children: React.ReactNode; pendingText?: string; className?: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} aria-busy={pending} className={cx(className, pending && "opacity-60")}>{pending ? pendingText : children}</button>;
}
