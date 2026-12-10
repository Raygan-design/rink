import { DashSkeleton, INVOICE_TAB_WIDTHS } from "@/components/dashboard/DashSkeleton";

/** Shows straight away when this screen is tapped; the real screen replaces it. Same three tabs as the real one, Analytics on. */
export default function Loading() {
  return <DashSkeleton title="Invoices" kind="invoiceAnalytics" tabs={3} tabWidths={INVOICE_TAB_WIDTHS} activeTab={2} action />;
}
