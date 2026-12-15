import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";
import { FORM_SELECT, pastCloseDay, shapeForm, SLUG_OK } from "@/lib/forms";
import { ogFonts } from "@/lib/og-fonts";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { mixHex } from "@/lib/utils";

/** The picture WhatsApp, X and email show beside a form link: the form's own cover, with its name under it. */
export const alt = "Form";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#14130F";
const MUTED = "#6B6A63";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const fonts = await ogFonts();
  let card: { title: string; who: string; accent: string; cover?: string } | null = null;

  if (hasAdmin() && SLUG_OK.test(slug.toLowerCase())) {
    const admin = createAdmin();
    const { data } = await admin.from("forms").select(FORM_SELECT).eq("slug", slug.toLowerCase()).maybeSingle();
    if (data) {
      const form = shapeForm(data as Record<string, unknown>);
      const { data: page } = await admin.from("pages").select("username,display_name,theme,delete_requested_at").eq("owner", form.owner).maybeSingle();
      const taking = form.status === "open" && !pastCloseDay(form.close_on);
      // a draft or closed form doesn't share its name or picture, same as its link preview text
      if (page && !page.delete_requested_at && taking) {
        const theme = (page.theme ?? {}) as { accent?: string };
        const look = form.look;
        const accent = !look.follow && look.accent ? look.accent : theme.accent || "#FF5A36";
        card = {
          title: form.title,
          who: page.display_name || page.username,
          accent,
          cover: look.cover !== false ? look.coverImage : undefined,
        };
      }
    }
  }

  if (!card) {
    return new ImageResponse(
      (
        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#F6F5F1", color: INK, fontSize: 56, fontWeight: 700 }}>
          Form
        </div>
      ),
      { ...size, fonts },
    );
  }

  const gradient = `linear-gradient(100deg, ${mixHex(card.accent, "#FFFFFF", 0.28)}, ${mixHex(card.accent, "#FFD29A", 0.72)})`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#F6F5F1" }}>
        <div style={{ position: "relative", display: "flex", height: 400, background: gradient, overflow: "hidden" }}>
          {card.cover ? (
            <img src={card.cover} alt="" width={1200} height={400} style={{ width: 1200, height: 400, objectFit: "cover" }} />
          ) : (
            <>
              <div style={{ position: "absolute", right: 90, top: 60, width: 260, height: 260, borderRadius: 999, background: "rgba(255,255,255,0.3)", display: "flex" }} />
              <div style={{ position: "absolute", left: 140, top: 190, width: 150, height: 150, borderRadius: 999, background: "rgba(255,255,255,0.3)", display: "flex" }} />
            </>
          )}
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "28px 72px 30px" }}>
          <div style={{ display: "flex", fontSize: 54, fontWeight: 700, color: INK, letterSpacing: -1.5, lineHeight: 1.1 }}>{card.title.slice(0, 60)}</div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", fontSize: 26, color: MUTED }}>A form from {card.who.slice(0, 40)}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <svg width="30" height="30" viewBox="16 16 70 70"><rect x="16" y="16" width="32" height="32" rx="10" fill="#FF5A36" /><rect x="16" y="54" width="32" height="32" rx="10" fill="#FF5A36" /><path d="M64 48a10 10 0 0 1-10-10V16a32 32 0 0 1 32 32z" fill="#14130F" /></svg>
              <div style={{ fontSize: 22, color: MUTED }}>{BRAND.displayName}</div>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
