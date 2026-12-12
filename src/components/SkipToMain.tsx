"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * A "Skip to content" link for every screen that has a <main> but no skip link of its own (sign-in, set-up, welcome,
 * short-link notices, legal pages, invoices). It finds the page's <main>, gives it an id if it has none, and points
 * at it. Screens that bring their own skip link (the landing page, the dashboard) are left alone.
 */
export function SkipToMain() {
  const path = usePathname();
  const [target, setTarget] = useState<string | null>(null);
  useEffect(() => {
    const own = document.querySelector("a.skip-link:not([data-auto]), a[href='#content']:not([data-auto]), a[href='#main']:not([data-auto])");
    const main = document.querySelector("main");
    if (own || !main) { setTarget(null); return; }
    if (!main.id) main.id = "main";
    if (!main.hasAttribute("tabindex")) { main.setAttribute("tabindex", "-1"); main.classList.add("outline-none"); }
    setTarget(main.id);
  }, [path]);
  if (!target) return null;
  return <a data-auto href={`#${target}`} className="skip-link">Skip to content</a>;
}
