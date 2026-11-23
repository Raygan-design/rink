import type { Metadata, Viewport } from "next";
import { fontClasses } from "@/lib/fonts";
import { BRAND } from "@/lib/brand";
import { Feedback } from "@/components/Feedback";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: `${BRAND.displayName} · ${BRAND.tagline}`, template: `%s · ${BRAND.displayName}` },
  description: "One link for everything you do, and invoices for everyone you work with. A link in bio that looks like you, plus invoices you can create, send and track.",
};

export const viewport: Viewport = { themeColor: "#FFFFFF", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontClasses}>
      <body className="min-h-dvh">
        {children}
        <Feedback />
        {/* iPhones only show pressed styles when the page listens for touches */}
        <script dangerouslySetInnerHTML={{ __html: "document.addEventListener('touchstart',function(){},{passive:true})" }} />
      </body>
    </html>
  );
}
