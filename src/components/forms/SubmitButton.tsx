"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

/** A button for a form whose action takes a moment: it shows it is working and can't be pressed twice. */
export function SubmitButton({ children, busy = "Working", className }: { children: ReactNode; busy?: string; className?: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={className}>{pending ? <><Loader2 size={16} className="mr-2 animate-spin" /> {busy}</> : children}</button>;
}
