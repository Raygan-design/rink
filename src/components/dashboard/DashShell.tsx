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
      {/* keyboard users jump past the menu straight to the screen's content */}
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] focus:rounded-xl focus:bg-ink focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-white">Skip to content</a>
      <Sidebar pageUrl={pageUrl} display={pageUrl.replace(/^https?:\/\//, "")} user={user} counts={counts} demo={demo} />
      <main id="content" tabIndex={-1} className="min-w-0 pb-24 outline-none md:pb-0">{children}</main>
      <TabBar counts={counts} demo={demo} />
      <DoneToast />
    </div>
  );
}
