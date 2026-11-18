import type { Metadata, Viewport } from "next";
import { fontClasses } from "@/lib/fonts";
import { BRAND } from "@/lib/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: `${BRAND.displayName} · ${BRAND.tagline}`, template: `%s · ${BRAND.displayName}` },
  description: "A link in bio you can make your own, with analytics and smart rules, plus invoices you can design, send and track. Made for creators and small businesses across Africa.",
};

export const viewport: Viewport = { themeColor: "#F6F5F1", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontClasses}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
