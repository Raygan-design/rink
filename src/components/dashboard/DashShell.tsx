import type { ReactNode } from "react";
import { DoneToast } from "@/components/dashboard/DoneToast";
import { Sidebar, TabBar, type NavCounts, type NavUser } from "@/components/dashboard/DashNav";

/**
 * The frame around every dashboard screen: the 232px sidebar from Figma, the
 * screen itself, and the tab bar on phones. The screen pads itself (DashPage),
 * so nothing here adds padding except room for the tab bar on phones.
 */
export function DashShell({ pageUrl, user, counts, demo, children }: { pageUrl: string; user: NavUser; counts?: NavCounts; demo?: boolean; children: ReactNode }) {
  return (
    <div className="dash min-h-dvh md:grid md:grid-cols-[232px_minmax(0,1fr)]">
      <Sidebar pageUrl={pageUrl} display={pageUrl.replace(/^https?:\/\//, "")} user={user} counts={counts} demo={demo} />
      <main className="min-w-0 pb-24 md:pb-0">{children}</main>
      <TabBar counts={counts} demo={demo} />
      <DoneToast />
    </div>
  );
}
