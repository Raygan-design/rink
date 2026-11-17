"use server";

import { redirect } from "next/navigation";
import { BRAND } from "@/lib/brand";
import { createClient, hasSupabase } from "@/lib/supabase/server";

export interface FormState { error?: string; message?: string }

const NOT_CONFIGURED: FormState = {
  error: "Supabase isn't set up yet. Add your keys to .env.local (see README).",
};

const safeNext = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "");
  return s.startsWith("/") && !s.startsWith("//") ? s : "/dashboard";
};

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  if (!hasSupabase()) return NOT_CONFIGURED;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
  });
  if (error) return { error: error.message };
  redirect(safeNext(formData.get("next")));
}

export async function signup(_: FormState, formData: FormData): Promise<FormState> {
  if (!hasSupabase()) return NOT_CONFIGURED;
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { error: "Use at least 8 characters for your password." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: String(formData.get("email") ?? "").trim(),
    password,
    options: { emailRedirectTo: `${BRAND.siteUrl}/auth/callback?next=/onboarding` },
  });
  if (error) return { error: error.message };
  if (data.session) redirect("/onboarding");
  return { message: "Check your inbox. We sent you a link to confirm your email." };
}

export async function requestReset(_: FormState, formData: FormData): Promise<FormState> {
  if (!hasSupabase()) return NOT_CONFIGURED;
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(String(formData.get("email") ?? "").trim(), {
    redirectTo: `${BRAND.siteUrl}/auth/callback?next=/reset-password`,
  });
  if (error) return { error: error.message };
  return { message: "If that email has an account, a reset link is on its way. It works for 30 minutes." };
}

export async function updatePassword(_: FormState, formData: FormData): Promise<FormState> {
  if (!hasSupabase()) return NOT_CONFIGURED;
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { error: "Use at least 8 characters." };
  if (password !== String(formData.get("confirm") ?? "")) return { error: "The two passwords don't match." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  redirect("/dashboard");
}

export async function signInWithGoogle() {
  if (!hasSupabase()) redirect("/login");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${BRAND.siteUrl}/auth/callback?next=/dashboard` },
  });
  if (error || !data.url) redirect("/login");
  redirect(data.url);
}

export async function signOut() {
  if (hasSupabase()) await (await createClient()).auth.signOut();
  redirect("/");
}
