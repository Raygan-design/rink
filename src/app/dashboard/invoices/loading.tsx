import { DashSkeleton } from "@/components/dashboard/DashSkeleton";

/** Shows straight away when this screen is tapped; the real screen replaces it. */
export default function Loading() {
  return <DashSkeleton title="Invoices" kind="invoices" tabs={3} activeTab={0} action />;
}
