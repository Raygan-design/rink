import type { NavUser } from "@/components/dashboard/DashNav";
import type { ShownNote } from "@/components/dashboard/NotificationBell";

/**
 * Sample data for the local sample-data dashboard (/demo/dash), so every
 * dashboard screen can be checked against Figma without a database. The words
 * and numbers follow the Figma frames (D1–D6, D1b) so the two can be compared
 * side by side.
 */

export const DEMO_BASE = "/demo/dash";
export const DEMO_USER: NavUser = { name: "Reagan’s Babe", avatar: null, accent: "#FF5A36", plan: "Free" };
export const DEMO_PAGE_URL = "https://rinkbio.com/reagansbabe";

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

/** The panel in Figma D1b: three new, then earlier ones. */
export function demoNotes(): ShownNote[] {
  const inv = `${DEMO_BASE}/invoices/inv12`;
  return [
    { id: "n1", tone: "paid", isNew: true, at: hoursAgo(2), title: "Ama says they paid invoice INV-1042", meta: "GH₵1,200 · 2 hours ago",
      href: inv, action: { label: "Confirm payment", href: `${inv}?record=1`, primary: true }, second: { label: "Open", href: inv } },
    { id: "n2", tone: "overdue", isNew: true, at: hoursAgo(5), title: "Invoice INV-1039 is 3 days overdue", meta: "Kofi Mensah · GH₵450",
      href: inv, action: { label: "Send reminder", href: inv } },
    { id: "n3", tone: "due", isNew: true, at: hoursAgo(8), title: "Invoice INV-1044 is due tomorrow", meta: "Zee Studios · GH₵2,000",
      href: inv, action: { label: "Send reminder", href: inv } },
    { id: "n4", tone: "milestone", isNew: false, at: hoursAgo(30), title: "Your page passed 1,000 views", meta: "Yesterday", href: `${DEMO_BASE}/analytics` },
    { id: "n5", tone: "usage", isNew: false, at: hoursAgo(40), title: "You have used 80% of this month’s free clicks", meta: "800 of 1,000 · resets on 1 Dec",
      href: `${DEMO_BASE}/settings?tab=billing`, action: { label: "See plans", href: `${DEMO_BASE}/settings?tab=billing` } },
    { id: "n6", tone: "reported", isNew: false, at: hoursAgo(60), title: "A short link you made was reported", meta: "rinkbio.com/l/9fk2a · we are checking it",
      href: `${DEMO_BASE}/links`, action: { label: "Review", href: `${DEMO_BASE}/links` } },
    { id: "n7", tone: "seen", isNew: false, at: hoursAgo(80), title: "Lagos Beats opened your invoice", meta: "INV-0009 · seen 2 times", href: inv },
  ];
}
