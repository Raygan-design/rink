import { Suspense, type ReactNode } from "react";
import { Avatar } from "@/components/dashboard/DashNav";
import { MeButton } from "@/components/dashboard/MeButton";
import { NotificationBell } from "@/components/dashboard/NotificationBell";
import { Notifications } from "@/components/dashboard/Notifications";
import { UpgradedWindow } from "@/components/plan/UpgradeDialog";
import { DEMO_USER, demoNotes } from "@/lib/demo-dash";
import { cx } from "@/lib/utils";

/**
 * The shell every dashboard screen sits in (Figma "Top bar"): a white bar with
 * the screen's name, its buttons and the bell, then the screen underneath.
 *
 * Computer: 64px tall, 28px in from the sides; buttons on the right, the bell last.
 * Phone: only the 56px line with the name, bell and your picture stays pinned.
 * The buttons sit in one row under it that scrolls away with the screen and
 * swipes sideways when they don't fit (Figma "Phone top bar").
 * The screen below gets the same 28px margins (20px on a phone).
 */
export function DashPage({
  title, sub, actions, centre, phoneActions, actionsOnPhone = true, lead, max = "max-w-[1680px]", demo, snug, tight, children,
}: {
  title: ReactNode;
  /** a line under the bar, only where the Figma screen has one */
  sub?: ReactNode;
  /** buttons and tabs, on the right of the bar */
  actions?: ReactNode;
  /** tabs in the middle of the bar on a computer (Invoices | Clients); first in the swipe row on a phone */
  centre?: ReactNode;
  /** the buttons in a different order on a phone (the main one first) */
  phoneActions?: ReactNode;
  /** false when the screen shows its own version of the buttons on a phone */
  actionsOnPhone?: boolean;
  /** anything between the bar and the screen, e.g. a plan notice */
  lead?: ReactNode;
  max?: string;
  /** phone margins of 16px and 14px from the top (Figma Insights), instead of 20px */
  snug?: boolean;
  /** the Invoices spacing (Figma): 22px from the bar on a computer; on a phone 16px sides, the tabs 14px down, 12px before the screen */
  tight?: boolean;
  /** the sample-data dashboard: shows sample notifications and picture */
  demo?: boolean;
  children: ReactNode;
}) {
  const bell = demo
    ? <NotificationBell notes={demoNotes()} newCount={demoNotes().filter((n) => n.isNew).length} />
    : <Suspense fallback={null}><Notifications /></Suspense>;
  const me = demo
    ? <span className="shrink-0 md:hidden"><Avatar user={DEMO_USER} size={32} /></span>
    : <Suspense fallback={null}><MeButton /></Suspense>;
  return (
    <>
      {!demo && <UpgradedWindow />}
      <header className="sticky top-0 z-[35] flex h-14 items-center gap-x-2 border-b border-line bg-surface pl-5 pr-4 md:h-16 md:gap-x-3 md:px-7">
        {centre && <div className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 lg:block">{centre}</div>}
        {typeof title === "string"
          ? <h1 className="min-w-0 flex-1 break-words font-display text-xl font-bold">{title}</h1>
          : <h1 className="flex min-w-0 flex-1 items-center font-display text-xl font-bold">{title}</h1>}
        {actions && <div className="hidden items-center gap-3 md:flex">{actions}</div>}
        <div className="flex shrink-0 items-center gap-2">{bell}{me}</div>
      </header>
      {/* the tabs sit in the middle of the bar only where there is room (1024 and up); on a tablet held upright they take this row, without the buttons, which stay in the bar */}
      {(centre || (actions && actionsOnPhone)) && (
        <div className={cx("swipe-row items-center gap-2", centre ? "md:px-7 lg:hidden" : "md:hidden", tight ? "px-4 pt-3.5" : "px-5 pt-3")}>
          {centre}
          {actionsOnPhone && (phoneActions ?? actions) ? <span className="contents md:hidden [&>*]:shrink-0 [&>*]:whitespace-nowrap">{phoneActions ?? actions}</span> : null}
        </div>
      )}
      <div className={cx("pb-12 md:px-7", tight ? "px-4 pt-3 md:pt-[22px]" : cx("md:pt-7", snug ? "px-4 pt-3.5" : "px-5 pt-5"))}>
        <div className={cx("mx-auto", max)}>
          {sub && <p className="-mt-1 mb-5 hidden text-sm text-muted md:block">{sub}</p>}
          {lead}
          {children}
        </div>
      </div>
    </>
  );
}
