import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";
import { shareText } from "@/lib/invoice-share";
import { defaultTimeZone } from "@/lib/currency";
import { todayIn } from "@/lib/range";
import { cleanBilling, lookOf, shapeInvoice } from "@/lib/invoices";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { readableOn } from "@/lib/utils";

/** The picture WhatsApp and email show beside an invoice link. */
export const alt = "Invoice";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#14130F";
const MUTED = "#6B6A63";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let card: { title: string; amount: string; what: string; when: string; owner: string; colour: string } | null = null;

  if (hasAdmin() && /^[a-z0-9-]{3,60}$/.test(slug)) {
    const admin = createAdmin();
    const { data } = await admin.from("invoices").select("*").eq("slug", slug).maybeSingle();
    if (data) {
      const inv = shapeInvoice(data as Record<string, unknown>);
      // a draft has not been sent to anyone, so its preview stays blank
      if (inv.status !== "draft") {
        const { data: page } = await admin.from("pages").select("username,display_name,billing,delete_requested_at").eq("owner", inv.owner).maybeSingle();
        const owner = page?.display_name || page?.username || BRAND.displayName;
        const share = shareText(inv, owner, todayIn(defaultTimeZone(inv.currency)));
        // an account waiting to be deleted shows nothing, here as on the invoice page itself
        if (!page?.delete_requested_at) card = { title: `Invoice ${inv.number}`, amount: share.amount, what: share.what, when: share.when, owner, colour: lookOf(inv, cleanBilling(page?.billing)).colour };
      }
    }
  }

  if (!card) {
    return new ImageResponse(
      (
        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#F6F5F1", color: INK, fontSize: 56, fontWeight: 700 }}>
          Invoice
        </div>
      ),
      size,
    );
  }

  const onColour = readableOn(card.colour);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#F6F5F1" }}>
        <div style={{ height: 18, background: card.colour, display: "flex" }} />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "58px 72px" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <div style={{ width: 64, height: 64, borderRadius: 999, background: card.colour, color: onColour, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, fontWeight: 700 }}>
                {card.owner.slice(0, 1).toUpperCase()}
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ fontSize: 30, fontWeight: 700, color: INK }}>{card.owner}</div>
                <div style={{ fontSize: 22, color: MUTED }}>{card.title}</div>
              </div>
            </div>
            <div style={{ display: "flex", fontSize: 104, fontWeight: 700, color: INK, marginTop: 40, letterSpacing: -3 }}>{card.amount}</div>
            {card.what ? <div style={{ display: "flex", fontSize: 30, color: MUTED, marginTop: 10 }}>{card.what.slice(0, 64)}</div> : null}
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", background: "#FFFFFF", border: "1px solid #E2E0D8", borderRadius: 999, padding: "12px 24px", fontSize: 24, fontWeight: 600, color: INK }}>
              {card.when}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <svg width="34" height="34" viewBox="16 16 70 70"><rect x="16" y="16" width="32" height="32" rx="10" fill="#FF5A36" /><rect x="16" y="54" width="32" height="32" rx="10" fill="#FF5A36" /><path d="M64 48a10 10 0 0 1-10-10V16a32 32 0 0 1 32 32z" fill="#14130F" /></svg>
              <div style={{ fontSize: 24, color: MUTED }}>Made with {BRAND.displayName}</div>
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
