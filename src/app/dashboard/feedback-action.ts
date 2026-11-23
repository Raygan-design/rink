"use server";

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
  const { error } = await supabase.from("feedback").insert({ user_id: user.id, kind, message, screen });
  if (error) return { error: /relation|does not exist/i.test(error.message) ? "Feedback isn't switched on yet. We are setting it up." : "Couldn't send that. Please try again." };
  return { ok: true };
}
