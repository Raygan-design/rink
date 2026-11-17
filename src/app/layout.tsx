import type { Metadata, Viewport } from "next";
import { fontClasses } from "@/lib/fonts";
import { BRAND } from "@/lib/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: `${BRAND.displayName} · ${BRAND.tagline}`, template: `%s · ${BRAND.displayName}` },
  description: "One link for everything you share. Short links, click tracking and a page that looks like you.",
};

export const viewport: Viewport = { themeColor: "#F6F5F1", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontClasses}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
