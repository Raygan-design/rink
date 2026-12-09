import Link from "next/link";
import { Logo } from "@/components/Logo";
import { BRAND } from "@/lib/brand";

/** The footer on every marketing page (Figma "Footer · marketing"). */
const COLS: [string, [string, string][]][] = [
  ["Product", [["Link in bio", "/#link-in-bio"], ["Invoices", "/#invoices"], ["Forms", "/#forms"], ["Link shortener", "/shorten"]]],
  ["Company", [["Log in", "/login"], ["Pricing", "/#pricing"], ["Support", `mailto:support@${BRAND.host}`]]],
  ["Legal", [["Terms", "/terms"], ["Privacy", "/privacy"], ["Report a link", "/report"]]],
];

export function MarketingFooter() {
  return (
    <footer data-site-footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-[22px] px-6 pb-9 pt-9 lg:gap-10 lg:px-[120px] lg:pb-10 lg:pt-14">
        <div className="flex flex-col gap-[22px] lg:flex-row lg:items-start">
          <div className="flex flex-col gap-[22px] lg:gap-3.5">
            <Logo />
            <p className="text-sm leading-[21px] text-muted lg:w-[280px] lg:text-[15px] lg:leading-[22px]">A home for your work. <br className="hidden lg:block" />A little less work to run it.</p>
          </div>
          <div className="flex gap-5 min-[390px]:gap-6 lg:ml-auto lg:gap-0">
            {COLS.map(([h, items]) => (
              <div key={h} className="flex flex-col lg:w-[180px] lg:gap-3">
                <p className="pb-1 text-xs font-semibold uppercase tracking-[0.06em] text-ink lg:pb-0 lg:text-[13px] lg:normal-case lg:tracking-normal">{h}</p>
                {items.map(([l, href]) => (
                  <Link key={l} href={href} className="flex min-h-11 items-center text-[13px] text-muted hover:text-ink lg:-my-3 lg:min-h-0 lg:py-3 lg:text-sm">{l}</Link>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="flex text-xs text-muted">
          <span>© {new Date().getFullYear()} Rink · {BRAND.host}</span>
          <span className="ml-auto hidden lg:block">Built for creators and small businesses across Africa</span>
        </div>
      </div>
    </footer>
  );
}
