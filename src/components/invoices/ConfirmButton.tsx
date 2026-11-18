"use client";

import type { ReactNode } from "react";

/** A submit button that asks first. For things that can't be undone. */
export function ConfirmButton({ question, className, children }: { question: string; className?: string; children: ReactNode }) {
  return <button className={className} onClick={(e) => { if (!window.confirm(question)) e.preventDefault(); }}>{children}</button>;
}
