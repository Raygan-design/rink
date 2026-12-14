import { NextResponse } from "next/server";

/**
 * Which country this visitor is in, from the network (Vercel adds the header). The landing page uses it to show
 * prices in the visitor's currency. Nothing is stored, and no one is identified: a two-letter code, or "".
 */
export const dynamic = "force-dynamic";

export function GET(req: Request) {
  const c = (req.headers.get("x-vercel-ip-country") ?? "").toUpperCase();
  return NextResponse.json({ country: /^[A-Z]{2}$/.test(c) ? c : "" }, { headers: { "Cache-Control": "private, no-store" } });
}
