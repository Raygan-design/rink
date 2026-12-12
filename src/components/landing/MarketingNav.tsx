"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { Logo } from "@/components/Logo";
import { cx } from "@/lib/utils";
import { scrollToSection } from "@/components/landing/motion";
import { useModal } from "@/components/useModal";

/**
 * The nav on every marketing page (Figma "Nav · marketing"): Link in bio, Invoices, Forms,
 * Pricing, Questions, Link shortener; then Log in and Get started free.
 * The current item is bold ink, the others regular and muted. On the landing page
 * the bold item follows the section in view. Sticky: white with a shadow after 8px.
 */
const ITEMS = [
  { id: "link-in-bio", label: "Link in bio" },
  { id: "invoices", label: "Invoices" },
  { id: "forms", label: "Forms" },
  { id: "pricing", label: "Pricing" },
  { id: "questions", label: "Questions" },
  { id: "shorten", label: "Link shortener", href: "/shorten" },
] as const;

export function MarketingNav({ page }: { page: "landing" | "shorten" }) {
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState<string | null>(page === "shorten" ? "shorten" : null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // landing: the bold item follows the section in view; none at the very top
  useEffect(() => {
    if (page !== "landing") return;
    const ids = ITEMS.filter((i) => !("href" in i)).map((i) => i.id);
    const spy = () => {
      const nav = document.querySelector<HTMLElement>("[data-marketing-nav]")?.offsetHeight ?? 76;
      let cur: string | null = null;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= nav + window.innerHeight * 0.3) cur = id;
      }
      setActive(cur);
    };
    spy();
    window.addEventListener("scroll", spy, { passive: true });
    return () => window.removeEventListener("scroll", spy);
  }, [page]);

  // "Explore …" links inside the page smooth-scroll too
  useEffect(() => {
    if (page !== "landing") return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest<HTMLElement>("[data-scroll]");
      if (!a) return;
      e.preventDefault();
      scrollToSection(a.dataset.scroll!);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [page]);

  const menu = useRef<HTMLDivElement>(null);
  useModal(open, menu, () => setOpen(false));
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  const go = (e: React.MouseEvent, id: string) => {
    if (page !== "landing") return; // other pages: the /#id link does the work
    e.preventDefault();
    setOpen(false);
    scrollToSection(id);
  };

  const hrefFor = (i: (typeof ITEMS)[number]) => ("href" in i ? i.href : page === "landing" ? `#${i.id}` : `/#${i.id}`);

  return (
    <>
      <header data-marketing-nav
        className={cx("sticky top-0 z-40 transition-[background-color,box-shadow] duration-200", scrolled ? "bg-surface shadow-[0_6px_24px_rgba(20,19,15,0.08)]" : "bg-surface")}>
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-2 px-4 min-[390px]:px-6 lg:h-[76px] lg:px-10 xl:px-[120px]">
          <Logo />
          <nav aria-label="Main" className="hidden flex-1 items-center justify-center gap-6 lg:flex xl:gap-8">
            {ITEMS.map((i) => {
              const on = active === i.id;
              return (
                <Link key={i.id} href={hrefFor(i)} onClick={"href" in i ? undefined : (e) => go(e, i.id)} aria-current={on ? "page" : undefined}
                  className={cx("whitespace-nowrap py-3 text-sm transition-colors", on ? "font-bold text-ink" : "font-normal text-muted hover:text-ink")}>
                  {i.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2 lg:ml-0 lg:gap-[22px]">
            <Link href="/login" className="hidden rounded-xl px-4 py-3 text-sm font-semibold transition-colors duration-150 lg:block">Log in</Link>
            <Link href="/signup" className="inline-flex min-h-11 items-center rounded-xl bg-accent px-3.5 text-[13px] font-semibold text-white hover:brightness-95 lg:min-h-0 lg:px-[18px] lg:py-3 lg:text-sm">
              <span className="lg:hidden">Get started</span><span className="hidden lg:inline">Get started free</span>
            </Link>
            <button type="button" onClick={() => setOpen(true)} aria-label="Open the menu" aria-expanded={open}
              className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-surface lg:hidden">
              <Menu size={18} />
            </button>
          </div>
        </div>
      </header>

      {/* phone: full-screen menu (Figma "Phone · menu open") */}
      {open && (
        <div ref={menu} role="dialog" aria-modal="true" aria-label="Menu" className="rk-fade fixed inset-0 z-50 flex flex-col overflow-y-auto bg-surface lg:hidden">
          <div className="flex h-16 shrink-0 items-center px-6">
            <Logo />
            <button type="button" onClick={() => setOpen(false)} aria-label="Close the menu" className="ml-auto grid h-11 w-11 place-items-center rounded-xl bg-app"><X size={16} /></button>
          </div>
          <nav aria-label="Main" className="flex shrink-0 flex-col px-6 pt-4">
            {ITEMS.map((i, n) => (
              <Link key={i.id} href={hrefFor(i)} onClick={(e) => { if ("href" in i) setOpen(false); else go(e, i.id); if (page !== "landing") setOpen(false); }}
                className={cx("flex items-center py-4 font-display text-2xl tracking-[-0.02em]", n > 0 && "border-t border-line", active === i.id ? "font-bold text-ink" : "font-medium text-ink/80")}>
                <span className="flex-1">{i.label}</span><ArrowRight size={18} className="text-muted" />
              </Link>
            ))}
          </nav>
          <div className="mt-auto flex shrink-0 flex-col gap-2.5 px-6 pb-8 pt-4">
            <Link href="/signup" className="rounded-[14px] bg-accent py-[15px] text-center text-[15px] font-semibold text-white">Get started free</Link>
            <Link href="/login" className="rounded-[14px] border border-line py-[15px] text-center text-[15px] font-semibold">Log in</Link>
          </div>
        </div>
      )}
    </>
  );
}
