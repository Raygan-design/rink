import { NextResponse, type NextRequest } from "next/server";
import { FILES_BUCKET, type FileAnswer } from "@/lib/forms";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { createClient, hasSupabase } from "@/lib/supabase/server";

/**
 * Opens a file someone attached to an answer. Files are private; this checks that the answer belongs to the signed-in
 * owner (through their own session, so another person's answer is simply not found) and then sends them to a link that
 * works for a few minutes.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!hasSupabase() || !hasAdmin()) return new NextResponse("Not set up", { status: 503 });
  const { id } = await params;
  const r = req.nextUrl.searchParams.get("r") ?? "";
  const q = req.nextUrl.searchParams.get("q") ?? "";
  if (!UUID.test(id) || !UUID.test(r) || !/^[a-z0-9]{3,12}$/.test(q)) return new NextResponse("Bad link", { status: 400 });
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new NextResponse("Please sign in", { status: 401 });
  const { data } = await supabase.from("form_responses").select("answers").eq("id", r).eq("form_id", id).maybeSingle();
  const file = (data?.answers as Record<string, FileAnswer> | undefined)?.[q];
  if (!file?.path || !file.path.startsWith(`${id}/`)) return new NextResponse("Not found", { status: 404 });
  const { data: signed, error } = await createAdmin().storage.from(FILES_BUCKET).createSignedUrl(file.path, 300, { download: false });
  if (error || !signed) return new NextResponse("Could not open that file", { status: 500 });
  return NextResponse.redirect(signed.signedUrl, { status: 302, headers: { "Cache-Control": "no-store" } });
}
