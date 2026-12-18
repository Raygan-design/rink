import { getPlan } from "@/lib/plan-limits";
import { plansEnforced } from "@/lib/plan-switch-server";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { maskEmail, maskPhone } from "@/lib/mask";
import { guessingBlocked, noteMiss } from "@/lib/miss-limit";
import { BRAND } from "@/lib/brand";
import { shareText } from "@/lib/invoice-share";
import { PublicInvoice } from "@/components/invoices/PublicInvoice";
import { defaultTimeZone } from "@/lib/currency";
import { todayIn } from "@/lib/range";
import { cleanBilling, INVOICE_SELECT, updatedLine, lookOf, paidSoFar, payFor, shapeInvoice, shownStatus, type InvoiceLook, type InvoiceRow } from "@/lib/invoices";
import { countsAsVisit } from "@/lib/track";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { createClient, hasSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  if (!hasAdmin() || !/^[a-z0-9-]{3,60}$/.test(slug)) return null;
  if (await guessingBlocked()) return null; // an address that keeps asking for links that do not exist gets "not found" for a while
  const admin = createAdmin();
  const { data } = await admin.from("invoices").select(INVOICE_SELECT).eq("slug", slug).maybeSingle();
  if (!data) { await noteMiss(); return null; }
  const inv = shapeInvoice(data as Record<string, unknown>);
  const { data: page } = await admin.from("pages").select("username,display_name,avatar_url,billing,delete_requested_at").eq("owner", inv.owner).maybeSingle();
  if (!page || page.delete_requested_at) return null; // an account waiting to be deleted shows nothing
  return { admin, inv, page };
}

/**
 * What WhatsApp and email show when the link is pasted: the invoice, not Rink.
 * Drafts give nothing away, and the client's own details are never in the preview.
 */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const found = await load(slug);
  const quiet: Metadata = { title: "Invoice", robots: { index: false, follow: false } };
  if (!found || found.inv.status === "draft") return quiet;
  const { inv, page } = found;
  const who = page.display_name || page.username;
  const share = shareText(inv, who, todayIn(defaultTimeZone(inv.currency)));
  return {
    title: share.title,
    description: share.description,
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      title: share.title,
      description: share.description,
      siteName: BRAND.displayName,
      url: `${BRAND.siteUrl}/i/${inv.slug}`,
    },
    twitter: { card: "summary_large_image", title: share.title, description: share.description },
  };
}

/** The invoice link a client opens. No account needed. Drafts are only visible to their owner. */
export default async function InvoiceLink({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ print?: string }> }) {
  const [{ slug }, { print }] = await Promise.all([params, searchParams]);
  // the made-up invoices on the landing page (rinkbio.com/i/zuribloom-0011)
  if (slug.toLowerCase().startsWith("zuribloom-")) redirect("/zuribloom");
  const found = await load(slug);
  if (!found) notFound();
  const { admin, inv, page } = found;

  let isOwner = false;
  if (hasSupabase()) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    isOwner = data.user?.id === inv.owner;
  }
  if (inv.status === "draft" && !isOwner) notFound();

  // Count the client's visits only: not the owner's own checks, not a chat app building a link preview, not a
  // saved PDF (?print=1), and not a refresh a moment later (the database ignores a repeat within 30 minutes).
  if (!isOwner && inv.status !== "draft" && print !== "1" && countsAsVisit(await headers())) {
    const { error } = await admin.rpc("record_invoice_open", { p_invoice: inv.id });
    // the function is installed by migration 0016: until it is run, count the old way
    if (error) await admin.from("invoices").update({ views: inv.views + 1, ...(inv.first_seen_at ? {} : { first_seen_at: new Date().toISOString() }) }).eq("id", inv.id);
  }

  const billing = cleanBilling(page.billing);
  const plan = await getPlan(admin, inv.owner);
  // only paid plans can switch the "Made with Rink" mark off (while paid plans are off, nobody is forced)
  const look = plan === "free" && (await plansEnforced()) ? { ...lookOf(inv, billing), credit: true } : lookOf(inv, billing);
  return <PublicView inv={inv} billing={billing} look={look} owner={{ name: page.display_name || page.username, tagline: look.tagline ?? billing.tagline, avatar: page.avatar_url }} preview={isOwner} autoPrint={print === "1"} />;
}

function PublicView({ inv, billing, look, owner, preview, autoPrint }: {
  inv: InvoiceRow; billing: ReturnType<typeof cleanBilling>; look: InvoiceLook; owner: { name: string; tagline: string; avatar: string | null }; preview: boolean; autoPrint: boolean;
}) {
  // "due today" and "overdue" follow the day where the money is from (cedis: Accra, naira: Lagos, shillings: Nairobi), not the server's UTC day
  // and not the viewer's own clock, so the status word and the due line always agree, and agree with the reminders
  const today = todayIn(defaultTimeZone(inv.currency));
  return (
    <PublicInvoice
      slug={inv.slug}
      inv={{ number: inv.number, currency: inv.currency, issue_date: inv.issue_date, due_date: inv.due_date, items: inv.items, discount: inv.discount, discount_percent: inv.discount_percent, tax_percent: inv.tax_percent, deposit_percent: inv.deposit_percent, note: inv.note, status: inv.status }}
      status={shownStatus(inv, today)} today={today} client={inv.client ? { name: inv.client.name, email: preview ? inv.client.email : maskEmail(inv.client.email ?? ""), phone: preview ? inv.client.phone : maskPhone(inv.client.phone ?? "") } : null} owner={owner}
      pay={payFor(inv, billing.pay)} look={look} paid={paidSoFar(inv)} saidPaid={Boolean(inv.client_says_paid_at)}
      preview={preview} autoPrint={autoPrint} paidAt={inv.paid_at} cancelledAt={inv.cancelled_at} updated={updatedLine(inv)}
    />
  );
}
