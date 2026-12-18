import { Suspense } from "react";
import { DemoPlanLock } from "@/components/plan/PlanLock";
import { DashShell } from "@/components/dashboard/DashShell";
import { DEMO_PAGE_URL, DEMO_USER } from "@/lib/demo-dash";

/**
 * Local only: the real dashboard frame (sidebar, top bars, tab bar) with
 * sample data, so each screen can be compared with its Figma frame without a
 * database. Not built into production.
 */
export default function DemoDashLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={null}><DemoPlanLock><DashShell demo pageUrl={DEMO_PAGE_URL} user={DEMO_USER} counts={{ "/dashboard/invoices": 1, "/dashboard/forms": 3 }}>{children}</DashShell></DemoPlanLock></Suspense>;
}
