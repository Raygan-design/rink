import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";
import { ogFonts } from "@/lib/og-fonts";
import { creatorName } from "@/lib/seo";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { readableOn } from "@/lib/utils";

/** The picture shown when someone shares rinkbio.com/<name>: the name, the one line, and the address, in the creator's own colours. */
export const alt = "A Rink page";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const fonts = await ogFonts();
  type Card = { username: string; display_name: string; bio: string; theme: { bg?: string; text?: string; accent?: string } };
  let page = null as Card | null;
  if (hasAdmin() && /^[a-z0-9_.-]{1,40}$/i.test(username)) {
    const { data } = await createAdmin().from("pages").select("username,display_name,bio,theme").eq("username", username.toLowerCase()).eq("published", true).maybeSingle();
    if (data) page = data as Card;
  }
  if (!page) {
    return new ImageResponse(
      (<div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#FFE9E3", color: "#14130F", fontSize: 64, fontWeight: 800 }}>{BRAND.displayName}</div>),
      { ...size, fonts },
    );
  }
  const bg = page.theme?.bg || "#FFE9E3";
  const text = page.theme?.text || "#14130F";
  const accent = page.theme?.accent || "#FF5A36";
  const name = creatorName(page);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: bg, color: text, padding: "64px 80px", fontFamily: "Inter" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <div style={{ width: 120, height: 120, borderRadius: 999, background: accent, color: readableOn(accent), display: "flex", alignItems: "center", justifyContent: "center", fontSize: 60, fontWeight: 800 }}>
            {name.slice(0, 1).toUpperCase()}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 72, fontWeight: 800, letterSpacing: -2 }}>{name.slice(0, 28)}</div>
            <div style={{ display: "flex", fontSize: 32, opacity: 0.7 }}>@{page.username}</div>
          </div>
        </div>
        {page.bio ? <div style={{ display: "flex", fontSize: 40, lineHeight: 1.25, opacity: 0.85 }}>{page.bio.slice(0, 110)}</div> : <div style={{ display: "flex" }} />}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 600 }}>{BRAND.host}/{page.username}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 24, opacity: 0.7 }}>
            <svg width="34" height="34" viewBox="16 16 70 70"><rect x="16" y="16" width="32" height="32" rx="10" fill="#FF5A36" /><rect x="16" y="54" width="32" height="32" rx="10" fill="#FF5A36" /><path d="M64 48a10 10 0 0 1-10-10V16a32 32 0 0 1 32 32z" fill={text} /></svg>
            Made with {BRAND.displayName}
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
