import { NextResponse } from "next/server";
import { receiptHtml } from "@/lib/billing-receipt";
import type { Receipt } from "@/lib/billing";
import { requirePage } from "@/lib/session";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/** A printable receipt for one of the owner's own payments (Download receipt). Only the owner can open it. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await requirePage();
  if (!hasAdmin() || !/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse("Not found", { status: 404 });
  const { data } = await createAdmin().from("payments").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!data) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(receiptHtml(data as Receipt, user.email ?? ""), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store", "x-robots-tag": "noindex", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'" },
  });
}
