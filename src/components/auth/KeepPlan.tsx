"use client";

import { useEffect } from "react";

export const PLAN_KEY = "rink.plan";

/** Remembers the plan picked on the landing page, so the welcome screen can pick it up after sign-up. */
export function KeepPlan({ plan, billing }: { plan: "starter" | "pro"; billing: "monthly" | "yearly" }) {
  useEffect(() => { try { localStorage.setItem(PLAN_KEY, `${plan}:${billing}`); } catch {} }, [plan, billing]);
  return null;
}
