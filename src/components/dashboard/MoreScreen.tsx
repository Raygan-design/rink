import Link from "next/link";
import { BarChart3, ChevronRight, Link2, Settings } from "lucide-react";
import { DashPage } from "@/components/dashboard/DashPage";

/** The More tab on a phone (Figma "Phone · More"): the places that did not fit in the bottom bar. */
export function MoreScreen({ demo }: { demo?: boolean }) {
  const base = demo ? "/demo/dash" : "/dashboard";
  const items = [
    { href: `${base}/analytics`, label: "Link insights", sub: "Who visits your page and taps your links", icon: BarChart3 },
    { href: `${base}/links`, label: "Link shortener", sub: "Short links that count their clicks", icon: Link2 },
    { href: `${base}/settings`, label: "Settings", sub: "Your account, plan and payments", icon: Settings },
  ];
  return (
    <DashPage demo={demo} title="More" max="max-w-[680px]">
      <ul className="overflow-hidden rounded-[20px] border border-line bg-surface">
        {items.map((x, i) => (
          <li key={x.href} className={i > 0 ? "border-t border-line" : ""}>
            <Link href={x.href} className="flex min-h-16 items-center gap-3.5 px-4 py-3 hover:bg-app">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-subtle"><x.icon size={19} /></span>
              <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold">{x.label}</span><span className="block text-[13px] text-muted">{x.sub}</span></span>
              <ChevronRight size={18} className="shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </DashPage>
  );
}
