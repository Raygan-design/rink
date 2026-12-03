import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

/** Staging and branch previews are never listed; the real site lists its marketing pages and creators' pages, and skips everything private. */
export default function robots(): MetadataRoute.Robots {
  if (process.env.VERCEL_ENV === "preview") return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/dashboard", "/demo", "/onboarding", "/auth", "/api",
        "/login", "/signup", "/forgot-password", "/reset-password", "/welcome",
        "/link/", "/report", "/zuribloom",
        // short links, invoices and forms are private or redirects, never search results
        "/l/", "/i/", "/f/",
      ],
    },
    sitemap: `${BRAND.siteUrl}/sitemap.xml`,
    host: BRAND.siteUrl,
  };
}
