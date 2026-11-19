"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkUsername } from "@/app/onboarding/actions";
import { BRAND } from "@/lib/brand";
import { maskEmail } from "@/lib/mask";
import { requirePage } from "@/lib/session";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export interface SettingsState { error?: string; message?: string }

export async function saveName(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const { supabase, page } = await requirePage();
  const name = String(formData.get("name") ?? "").trim().slice(0, 60);
  if (!name) return { error: "Add your name or brand." };
  const { error } = await supabase.from("pages").update({ display_name: name }).eq("id", page.id);
  if (error) return { error: error.message };
  revalidatePath("/dashboard", "layout");
  return { message: "Saved." };
}

export async function sendPasswordLink(): Promise<SettingsState> {
  const { user } = await requirePage();
  if (!user.email) return { error: "No email on this account." };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(user.email, { redirectTo: `${BRAND.siteUrl}/auth/callback?next=/reset-password` });
  if (error) return { error: error.message };
  return { message: `We sent a link to ${maskEmail(user.email)}. It works for 30 minutes.` };
}

/** New sign-in email. Supabase emails a link to confirm it; the old one keeps working until then. */
export async function changeEmail(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const { user } = await requirePage();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Type a full email, like you@example.com." };
  if (email === user.email) return { error: "That is already your email." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: `${BRAND.siteUrl}/auth/callback?next=/dashboard/settings` });
  if (error) return { error: error.message };
  return { message: `We sent a link to ${maskEmail(email)}. Open it to finish the change.` };
}

/** A new page address. The old one stops working, so the form says so first. */
export async function changeUsername(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const { supabase, page } = await requirePage();
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  if (username === page.username) return { error: "That is already your link." };
  const check = await checkUsername(username);
  if (!check.ok) return { error: check.reason ?? "That link can't be used." };
  const { error } = await supabase.from("pages").update({ username }).eq("id", page.id);
  if (error) return { error: error.code === "23505" ? "Someone already has that link." : error.message };
  revalidatePath("/dashboard", "layout");
  return { message: "Saved. Share your new link from now on." };
}

export async function deleteAccount(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const { user, page } = await requirePage();
  if (String(formData.get("confirm") ?? "").trim().toLowerCase() !== page.username) return { error: `Type ${page.username} to confirm.` };
  if (!hasAdmin()) return { error: "Deleting isn't available right now. Contact support." };
  const { error } = await createAdmin().auth.admin.deleteUser(user.id);
  if (error) return { error: error.message };
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
