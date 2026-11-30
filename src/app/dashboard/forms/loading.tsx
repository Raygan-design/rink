import { DashSkeleton } from "@/components/dashboard/DashSkeleton";

/** Shows straight away when Forms is tapped; the real screen replaces it. */
export default function Loading() {
  return <DashSkeleton title="Forms" kind="forms" action />;
}
