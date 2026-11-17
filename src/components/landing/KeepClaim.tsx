"use client";

import { useEffect } from "react";
import { CLAIM_KEY } from "@/components/landing/ClaimForm";

/** Remembers the name picked on the landing page, so onboarding can fill it in after sign-up. */
export function KeepClaim({ name }: { name: string }) {
  useEffect(() => { try { localStorage.setItem(CLAIM_KEY, name); } catch {} }, [name]);
  return null;
}
