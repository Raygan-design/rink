import { cookies } from "next/headers";
import { NotificationBell } from "@/components/dashboard/NotificationBell";
import { INVOICE_SELECT, type InvoiceRow } from "@/lib/invoices";
import { invoiceNotes, isNew, NOTES_SEEN_COOKIE, sortNotes } from "@/lib/notifications";
import { createClient, hasSupabase } from "@/lib/supabase/server";

/** Works out what is worth telling them, then hands it to the bell. */
export async function Notifications() {
  if (!hasSupabase()) return null;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;

  const { data } = await supabase.from("invoices").select(INVOICE_SELECT)
    .order("created_at", { ascending: false }).limit(60);
  const notes = sortNotes(invoiceNotes((data ?? []) as unknown as InvoiceRow[])).slice(0, 12);
  const seenAt = (await cookies()).get(NOTES_SEEN_COOKIE)?.value ?? "";
  const shown = notes.map((n) => ({ ...n, isNew: isNew(n, seenAt) }));
  return <NotificationBell notes={shown} newCount={shown.filter((n) => n.isNew).length} />;
}
