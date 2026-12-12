import type { Metadata, Viewport } from "next";
import { fontClasses } from "@/lib/fonts";
import { BRAND } from "@/lib/brand";
import { SITE_DESCRIPTION, SITE_TITLE } from "@/lib/seo";
import { Feedback } from "@/components/Feedback";
import { CookieNotice } from "@/components/CookieNotice";
import { ScrollHints } from "@/components/ScrollHints";
import { checkEnv } from "@/lib/env-check";
import { SkipToMain } from "@/components/SkipToMain";
import "./globals.css";

export const metadata: Metadata = {
  // every address on the site is built from this one (canonical links, preview pictures)
  metadataBase: new URL(BRAND.siteUrl),
  title: { default: `${BRAND.displayName} · ${SITE_TITLE}`, template: `%s · ${BRAND.displayName}` },
  description: SITE_DESCRIPTION,
  applicationName: BRAND.displayName,
  keywords: ["link in bio", "bio link", "short links", "link tracking", "invoice generator", "creators in Africa", "Ghana", "Nigeria", "Kenya", "South Africa"],
  openGraph: { type: "website", siteName: BRAND.displayName, locale: "en", title: `${BRAND.displayName} · ${SITE_TITLE}`, description: SITE_DESCRIPTION },
  twitter: { card: "summary_large_image", title: `${BRAND.displayName} · ${SITE_TITLE}`, description: SITE_DESCRIPTION },
};

export const viewport: Viewport = { themeColor: "#FFFFFF", width: "device-width", initialScale: 1, colorScheme: "light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  checkEnv();
  return (
    <html lang="en" className={fontClasses}>
      <body className="min-h-dvh">
        <SkipToMain />
        {children}
        <Feedback />
        <CookieNotice />
        <ScrollHints />
        {/* iPhones only show pressed styles when the page listens for touches */}
        <script dangerouslySetInnerHTML={{ __html: "document.addEventListener('touchstart',function(){},{passive:true})" }} />
      </body>
    </html>
  );
}
