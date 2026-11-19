import { Suspense, type ReactNode } from "react";
import { Avatar } from "@/components/dashboard/DashNav";
import { MeButton } from "@/components/dashboard/MeButton";
import { NotificationBell } from "@/components/dashboard/NotificationBell";
import { Notifications } from "@/components/dashboard/Notifications";
import { DEMO_USER, demoNotes } from "@/lib/demo-dash";
import { cx } from "@/lib/utils";

/**
 * The shell every dashboard screen sits in (Figma "Top bar"): a white bar with
 * the screen's name, its buttons and the bell, then the screen underneath.
 *
 * Computer: 64px tall, 28px in from the sides; buttons on the right, the bell last.
 * Phone: 56px tall; name, bell and your picture on one line, buttons wrap below.
 * The screen below gets the same 28px margins (20px on a phone).
 */
export function DashPage({
  title, sub, actions, actionsOnPhone = true, lead, max = "max-w-6xl", demo, children,
}: {
  title: ReactNode;
  /** a line under the bar, only where the Figma screen has one */
  sub?: string;
  /** buttons and tabs, on the right of the bar */
  actions?: ReactNode;
  /** false when the screen shows its own version of the buttons on a phone */
  actionsOnPhone?: boolean;
  /** anything between the bar and the screen, e.g. a plan notice */
  lead?: ReactNode;
  max?: string;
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
      <header className="sticky top-0 z-30 flex min-h-14 flex-wrap items-center gap-x-2 gap-y-2 border-b border-line bg-surface py-2 pl-5 pr-4 md:h-16 md:flex-nowrap md:gap-x-3 md:px-7 md:py-0">
        {typeof title === "string"
          ? <h1 className="order-1 min-w-0 flex-1 truncate font-display text-xl font-bold">{title}</h1>
          : <h1 className="order-1 flex min-w-0 flex-1 items-center font-display text-xl font-bold">{title}</h1>}
        <div className="order-2 flex shrink-0 items-center gap-2 md:order-3">{bell}{me}</div>
        {actions && <div className={cx("order-3 basis-full flex-wrap items-center gap-2 pb-1 md:order-2 md:flex md:basis-auto md:flex-nowrap md:gap-3 md:pb-0", actionsOnPhone ? "flex" : "hidden")}>{actions}</div>}
      </header>
      <div className="px-5 pb-12 pt-5 md:px-7 md:pt-7">
        <div className={cx("mx-auto", max)}>
          {sub && <p className="-mt-1 mb-5 text-sm text-muted">{sub}</p>}
          {lead}
          {children}
        </div>
      </div>
    </>
  );
}
