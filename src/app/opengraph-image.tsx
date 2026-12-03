import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";

/** The picture WhatsApp, X and Google show when rinkbio.com is shared. */
export const alt = "Rink: link in bio, short links and invoices for creators in Africa";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#FFE9E3", padding: "64px 80px", color: "#14130F" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <svg width="64" height="64" viewBox="16 16 70 70"><rect x="16" y="16" width="32" height="32" rx="10" fill="#FF5A36" /><rect x="16" y="54" width="32" height="32" rx="10" fill="#FF5A36" /><path d="M64 48a10 10 0 0 1-10-10V16a32 32 0 0 1 32 32z" fill="#14130F" /></svg>
          <div style={{ display: "flex", fontSize: 48, fontWeight: 700, letterSpacing: -1 }}>{BRAND.name}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 88, fontWeight: 700, letterSpacing: -3, lineHeight: 1.04 }}><div style={{ display: "flex" }}>One link for everything</div><div style={{ display: "flex", color: "#FF5A36" }}>you do.</div></div>
          <div style={{ display: "flex", fontSize: 34, color: "#6B6A63", marginTop: 24 }}>Link in bio, short links and invoices for creators in Africa.</div>
        </div>
        <div style={{ display: "flex", fontSize: 28, fontWeight: 600, color: "#FF5A36" }}>{BRAND.host}</div>
      </div>
    ),
    size,
  );
}
