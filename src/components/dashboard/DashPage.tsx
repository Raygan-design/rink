import { Suspense, type ReactNode } from "react";
import { MeButton } from "@/components/dashboard/MeButton";
import { Notifications } from "@/components/dashboard/Notifications";
import { cx } from "@/lib/utils";

/**
 * The shell every dashboard screen sits in: the white bar across the top with
 * the screen's name and its buttons, then the screen itself underneath.
 *
 * The bar is full width, so it cancels the padding the dashboard layout puts
 * around the page. Keep it a direct child of that layout's <main>.
 */
export function DashPage({
  title, sub, actions, lead, max = "max-w-6xl", children,
}: {
  title: ReactNode;
  /** one line under the bar saying what the screen is for */
  sub?: string;
  /** buttons and tabs, pinned to the right of the bar */
  actions?: ReactNode;
  /** anything extra between the bar and the screen, e.g. a plan notice */
  lead?: ReactNode;
  max?: string;
  children: ReactNode;
}) {
  return (
    <>
      <header className="sticky top-0 z-30 -mx-5 -mt-8 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-surface px-5 py-3 md:-mx-10 md:-mt-11 md:px-10 md:py-3.5">
        {/*
          On a phone the name takes the whole first line and the buttons wrap
          underneath, so a long name is never squeezed to nothing. From md up
          it all sits on one line again.
          A plain name truncates; a node (a switcher, a back arrow) keeps its
          own overflow so menus can open.
        */}
        <div className="flex min-w-0 basis-full items-center gap-3 md:flex-1 md:basis-auto">
          {typeof title === "string"
            ? <h1 className="min-w-0 flex-1 truncate font-display text-xl font-bold md:text-[22px]">{title}</h1>
            : <h1 className="flex min-w-0 flex-1 items-center font-display text-xl font-bold md:text-[22px]">{title}</h1>}
          <Suspense fallback={null}><Notifications /></Suspense>
          <Suspense fallback={null}><MeButton /></Suspense>
        </div>
        {actions}
      </header>
      <div className={cx("mx-auto pt-5 md:pt-7", max)}>
        {sub && <p className="mb-5 -mt-1 text-sm text-muted">{sub}</p>}
        {lead}
        {children}
      </div>
    </>
  );
}
