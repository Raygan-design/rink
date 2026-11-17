"use server";

import { redirect } from "next/navigation";
import { BRAND } from "@/lib/brand";
import { createClient, hasSupabase } from "@/lib/supabase/server";

/** `resend` is set when the email still needs confirming, so the form can offer a new link. */
export interface FormState { error?: string; message?: string; resend?: string }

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
  const email = String(formData.get("email") ?? "").trim();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: String(formData.get("password") ?? ""),
  });
  if (error) {
    if (/not confirmed/i.test(error.message)) {
      return { error: "Your email isn't confirmed yet. Check your inbox for the link, or send a new one.", resend: email };
    }
    if (/invalid login/i.test(error.message)) {
      return { error: "That email or password isn't right. Forgot it? Use “Forgot password?” below." };
    }
    return { error: error.message };
  }
  redirect(safeNext(formData.get("next")));
}

export async function resendConfirmation(_: FormState, formData: FormData): Promise<FormState> {
  if (!hasSupabase()) return NOT_CONFIGURED;
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: String(formData.get("email") ?? "").trim(),
    options: { emailRedirectTo: `${BRAND.siteUrl}/auth/callback?next=/onboarding` },
  });
  if (error) return { error: error.message };
  return { message: "Sent. Check your inbox (and spam) for a new confirmation link." };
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
  if (error || !data.url) redirect("/login?error=google");
  redirect(data.url);
}

/** Link a Google identity to an account that signed up with email, so they can also sign in with Google. */
export async function connectGoogle() {
  if (!hasSupabase()) redirect("/dashboard/settings");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.linkIdentity({
    provider: "google",
    options: { redirectTo: `${BRAND.siteUrl}/auth/callback?next=/dashboard/settings` },
  });
  if (error || !data?.url) redirect("/dashboard/settings?error=google");
  redirect(data.url);
}

export async function signOut() {
  if (hasSupabase()) await (await createClient()).auth.signOut();
  redirect("/");
}
