"use server";

import { emailFeedback } from "@/lib/feedback-email";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { createClient, hasSupabase } from "@/lib/supabase/server";

export interface FeedbackState { ok?: boolean; error?: string }
const KINDS = ["idea", "problem", "love", "other"];

/** One message from a logged-in person. Kept in the `feedback` table; the owner reads it in Supabase. */
export async function sendFeedback(_: FeedbackState, formData: FormData): Promise<FeedbackState> {
  if (!hasSupabase()) return { error: "Feedback isn't switched on here." };
  const message = String(formData.get("message") ?? "").trim().slice(0, 2000);
  const kind = String(formData.get("kind") ?? "other");
  if (message.length < 3) return { error: "Tell us a little more, then send." };
  if (!KINDS.includes(kind)) return { error: "Pick what kind of message it is." };
  const screen = String(formData.get("screen") ?? "").slice(0, 120) || null;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in again, then send it." };
  // at most 5 messages an hour per person, so it can't be used to flood the inbox
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const { count } = hasAdmin() ? await createAdmin().from("feedback").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", hourAgo) : { count: 0 };
  if ((count ?? 0) >= 5) return { error: "You've sent a few messages already. Please try again in an hour." };
  const { error } = await supabase.from("feedback").insert({ user_id: user.id, kind, message, screen });
  if (error) return { error: /relation|does not exist/i.test(error.message) ? "Feedback isn't switched on yet. We are setting it up." : "Couldn't send that. Please try again." };
  const { data: page } = await supabase.from("pages").select("username").eq("owner", user.id).maybeSingle();
  emailFeedback({ from: user.email, username: page?.username ?? null, kind, message, screen });
  return { ok: true };
}
