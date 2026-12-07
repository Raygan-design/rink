"use client";

import { useEffect } from "react";

/**
 * The phone and invoice mockups on the landing page are drawn with the real page parts, which include their own
 * header and footer. They are pictures here, so they must not count as page landmarks: a screen reader should find
 * ONE header (the nav) and ONE footer (the site footer). This marks the mockup ones as plain, and keeps doing so if the
 * demo redraws them.
 */
export function MockupLandmarks() {
  useEffect(() => {
    const fix = () => {
      document.querySelectorAll<HTMLElement>("main header, main footer, [data-phone-screen] header, [data-phone-screen] footer").forEach((el) => {
        if (el.hasAttribute("data-marketing-nav") || el.hasAttribute("data-site-footer")) return;
        if (el.getAttribute("role") !== "presentation") el.setAttribute("role", "presentation");
      });
    };
    fix();
    const mo = new MutationObserver(fix);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  return null;
}
