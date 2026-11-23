import { DashSkeleton } from "@/components/dashboard/DashSkeleton";

/** One short link's own page: shows straight away when a link is tapped; the real page replaces it. */
export default function Loading() {
  return <DashSkeleton title="Link" kind="linkdata" back="Link shortener" />;
}
