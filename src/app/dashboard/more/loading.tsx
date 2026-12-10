import { DashSkeleton } from "@/components/dashboard/DashSkeleton";

/** Shows straight away when this screen is tapped; the real screen replaces it. (Without this it showed Home's.) */
export default function Loading() {
  return <DashSkeleton title="More" kind="list" />;
}
