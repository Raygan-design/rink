import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";
import { ogFonts } from "@/lib/og-fonts";

/** The picture WhatsApp, X and Google show when rinkbio.com is shared. */
export const alt = "Rink: link in bio, forms and invoices for creators and business owners";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const LINKS = [
  { label: "My latest video", bg: "#FFFFFF", fg: "#14130F" },
  { label: "Book me", bg: "#FFE9E3", fg: "#14130F" },
  { label: "Send an invoice", bg: "#FF5A36", fg: "#FFFFFF" },
];

export default async function Image() {
  const fonts = await ogFonts();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#F6F5F1", color: "#14130F", fontFamily: "Inter", position: "relative" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 0 64px 80px", width: 720 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <svg width="64" height="64" viewBox="16 16 70 70"><rect x="16" y="16" width="32" height="32" rx="10" fill="#FF5A36" /><rect x="16" y="54" width="32" height="32" rx="10" fill="#FF5A36" /><path d="M64 48a10 10 0 0 1-10-10V16a32 32 0 0 1 32 32z" fill="#14130F" /></svg>
            <div style={{ display: "flex", fontSize: 52, fontWeight: 800, letterSpacing: -2 }}>{BRAND.name}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", flexDirection: "column", fontSize: 84, fontWeight: 800, letterSpacing: -3.5, lineHeight: 1.04 }}>
              <div style={{ display: "flex" }}>One link for</div>
              <div style={{ display: "flex" }}>everything</div>
              <div style={{ display: "flex", color: "#FF5A36" }}>you do.</div>
            </div>
            <div style={{ display: "flex", fontSize: 28, fontWeight: 600, color: "#6B6A63", marginTop: 26, maxWidth: 560, lineHeight: 1.3 }}>Link in bio, forms and invoices for creators and business owners.</div>
          </div>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 600, color: "#FF5A36" }}>{BRAND.host}</div>
        </div>
        <div style={{ position: "absolute", right: 80, bottom: 0, width: 340, height: 500, background: "#14130F", borderRadius: "44px 44px 0 0", padding: "44px 28px 0", display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ display: "flex", width: 96, height: 96, borderRadius: 999, background: "#FF5A36" }} />
          <div style={{ display: "flex", fontSize: 24, fontWeight: 800, color: "#FFFFFF", marginTop: 16, marginBottom: 22 }}>Ama Mensah</div>
          {LINKS.map((l) => (
            <div key={l.label} style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: 58, borderRadius: 999, background: l.bg, color: l.fg, fontSize: 21, fontWeight: 800, marginBottom: 14 }}>{l.label}</div>
          ))}
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
