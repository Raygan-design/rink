"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { BRAND } from "@/lib/brand";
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
  return { message: `We sent a link to ${user.email}. It works for 30 minutes.` };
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
