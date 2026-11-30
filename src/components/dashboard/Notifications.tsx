import { cookies } from "next/headers";
import { NotificationBell } from "@/components/dashboard/NotificationBell";
import { INVOICE_SELECT, shapeInvoice } from "@/lib/invoices";
import { formsWithUnread } from "@/lib/form-data";
import { pageFacts } from "@/lib/notification-facts";
import { formNotes, invoiceNotes, isNew, NOTES_SEEN_COOKIE, pageNotes, sortNotes } from "@/lib/notifications";
import { hasSupabase } from "@/lib/supabase/server";
import { viewerTimeZone } from "@/lib/stats-load";
import { todayIn } from "@/lib/range";
import { requirePage } from "@/lib/session";

/** Works out what is worth telling them, then hands it to the bell. */
export async function Notifications() {
  if (!hasSupabase()) return null;
  // the same check the screen already did on this request, not a new trip
  const { supabase, user, page } = await requirePage();
  const [{ data }, facts, unreadForms] = await Promise.all([
    supabase.from("invoices").select(INVOICE_SELECT).order("created_at", { ascending: false }).limit(60),
    pageFacts(supabase, user.id, page.id),
    formsWithUnread(supabase),
  ]);
  const invoices = (data ?? []).map((r) => shapeInvoice(r as Record<string, unknown>));
  const notes = sortNotes([...invoiceNotes(invoices, todayIn(await viewerTimeZone())), ...formNotes(unreadForms), ...pageNotes(facts)]).slice(0, 20);
  const seenAt = (await cookies()).get(NOTES_SEEN_COOKIE)?.value ?? "";
  const shown = notes.map((n) => ({ ...n, isNew: isNew(n, seenAt) }));
  return <NotificationBell notes={shown} newCount={shown.filter((n) => n.isNew).length} />;
}
