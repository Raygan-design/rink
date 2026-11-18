import type { Metadata, Viewport } from "next";
import { fontClasses } from "@/lib/fonts";
import { BRAND } from "@/lib/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: `${BRAND.displayName} · ${BRAND.tagline}`, template: `%s · ${BRAND.displayName}` },
  description: "One app to run your business: a link in bio that looks like you and invoices you can create, share and track. More tools on the way.",
};

export const viewport: Viewport = { themeColor: "#F6F5F1", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontClasses}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
