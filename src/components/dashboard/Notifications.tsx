import { cookies } from "next/headers";
import { NotificationBell } from "@/components/dashboard/NotificationBell";
import { INVOICE_SELECT, shapeInvoice } from "@/lib/invoices";
import { pageFacts } from "@/lib/notification-facts";
import { invoiceNotes, isNew, NOTES_SEEN_COOKIE, pageNotes, sortNotes } from "@/lib/notifications";
import { createClient, hasSupabase } from "@/lib/supabase/server";

/** Works out what is worth telling them, then hands it to the bell. */
export async function Notifications() {
  if (!hasSupabase()) return null;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;

  const { data: page } = await supabase.from("pages").select("id").eq("owner", auth.user.id).maybeSingle();
  const [{ data }, facts] = await Promise.all([
    supabase.from("invoices").select(INVOICE_SELECT).order("created_at", { ascending: false }).limit(60),
    pageFacts(supabase, auth.user.id, (page?.id as string) ?? null),
  ]);
  const invoices = (data ?? []).map((r) => shapeInvoice(r as Record<string, unknown>));
  const notes = sortNotes([...invoiceNotes(invoices), ...pageNotes(facts)]).slice(0, 20);
  const seenAt = (await cookies()).get(NOTES_SEEN_COOKIE)?.value ?? "";
  const shown = notes.map((n) => ({ ...n, isNew: isNew(n, seenAt) }));
  return <NotificationBell notes={shown} newCount={shown.filter((n) => n.isNew).length} />;
}
