"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkUsername } from "@/app/onboarding/actions";
import { emailChangeStartedHere, endEmailChange, startEmailChange } from "@/lib/email-change-flow";
import { dayMonth, LINK_EVERY_DAYS, nextLinkChange } from "@/lib/link-rule";
import { maskEmail } from "@/lib/mask";
import { requirePage } from "@/lib/session";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { linkClient, linkTo } from "@/lib/supabase/links";
import { createClient } from "@/lib/supabase/server";

/** `sent`: the email a change link just went to */
export interface SettingsState { error?: string; message?: string; sent?: string; /** the email that is now on the account */ changed?: string }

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
  // the link works in any browser or app (see lib/supabase/links)
  const { error } = await linkClient().auth.resetPasswordForEmail(user.email, { redirectTo: linkTo("/reset-password") });
  if (error) return { error: error.message };
  return { message: `We sent a link to ${maskEmail(user.email)}. It works for 30 minutes.` };
}

/**
 * A new password, straight from Settings: no email needed while logged in.
 * If Supabase wants them to prove it's them first, it says so and they can
 * have a link emailed instead.
 */
export async function changePassword(_: SettingsState, formData: FormData): Promise<SettingsState> {
  await requirePage();
  const password = String(formData.get("password") ?? "");
  const again = String(formData.get("again") ?? "");
  if (password.length < 8) return { error: "Use at least 8 characters." };
  if (password !== again) return { error: "The two passwords don't match." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password, data: { password_changed_at: new Date().toISOString() } });
  if (error) {
    if (/reauth|recent|nonce/i.test(error.message)) return { error: "For safety we need to check it's you. Use \"Email me a link instead\"." };
    if (/same|different from the old/i.test(error.message)) return { error: "That's your current password. Pick a new one." };
    return { error: error.message };
  }
  revalidatePath("/dashboard/settings");
  return { message: "Password changed." };
}

/**
 * A logged-in client for sending the change-email link, so the link works in
 * any browser or app (see lib/supabase/links). It borrows this login without
 * changing it.
 */
async function linkClientAsUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getSession();
  if (!data.session) return null;
  const c = linkClient();
  const { error } = await c.auth.setSession({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
  return error ? null : c;
}

const emailError = (message: string): SettingsState => {
  if (/already|registered|exists/i.test(message)) return { error: "Another account already uses that email." };
  if (/rate|seconds|too many|security purposes/i.test(message)) return { error: "Please wait a minute before trying again." };
  return { error: message };
};

/**
 * Change email, the usual way (Figma D6 · Change email): they type the new
 * email and, if they have one, their password. We email a link to the new
 * address; nothing changes until it is opened. The old email keeps working.
 */
export async function changeEmail(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const { user } = await requirePage();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Type a full email, like you@example.com." };
  if (email === user.email) return { error: "That is already your email." };
  const hasPassword = (user.identities ?? []).some((i) => i.provider === "email");
  if (hasPassword) {
    if (!password) return { error: "Type your password, so we know it's you." };
    // checked on a separate client, so this login stays as it is
    const { error } = await linkClient().auth.signInWithPassword({ email: user.email ?? "", password });
    if (error) return { error: /invalid/i.test(error.message) ? "That password isn't right." : error.message };
  }
  const c = await linkClientAsUser();
  if (!c) return { error: "Please log in again, then try." };
  const { error } = await c.auth.updateUser({ email }, { emailRedirectTo: linkTo("/dashboard/settings?changed=email") });
  if (error) return emailError(error.message);
  await startEmailChange(user.id, email);
  revalidatePath("/dashboard/settings");
  return { message: `We sent a code to ${maskEmail(email)}.`, sent: email };
}

/**
 * The second step of changing email: the 6-digit code that went to the new
 * address. It is checked against the email that is waiting on this account
 * (never one the browser sends), and the email changes the moment it is right.
 * Needs "Secure email change" switched off in Supabase, so the new address is
 * the only one that has to be confirmed (see supabase/email-templates/README.md).
 */
export async function verifyEmailCode(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const { user } = await requirePage();
  const code = String(formData.get("code") ?? "").replace(/\D/g, "");
  // 6 numbers once Supabase's "Email OTP Length" is 6; accepts up to 10 so a different setting never blocks anyone
  if (code.length < 6 || code.length > 10) return { error: "Type the numbers from the email." };
  const waiting = user.new_email;
  if (!waiting) return { error: "There's no change waiting. Start again." };
  // only the change started in this window, in the last 15 minutes: anything older starts again
  if (!(await emailChangeStartedHere(user.id, waiting))) return { error: "For your safety, please start again: close this window, tap Change and type your new email and password." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email: waiting, token: code, type: "email_change" });
  if (error) {
    if (/rate|too many|seconds|security purposes/i.test(error.message)) return { error: "Too many tries. Please wait a minute and try again." };
    if (/expired|invalid|not found|incorrect/i.test(error.message)) return { error: "That code isn't right, or it has run out. Check it, or send a new one." };
    return { error: error.message };
  }
  // with "Secure email change" on, the new address alone isn't enough: nothing has changed yet
  if (!data.session && data.user?.email !== waiting) return { error: "Almost: your account also wants a code from your old email. Please contact support." };
  await endEmailChange();
  revalidatePath("/dashboard", "layout");
  return { message: "Your email is changed.", changed: waiting };
}

/** Send a fresh code to the email that's waiting (the old one stops working). */
export async function resendEmailChange(): Promise<SettingsState> {
  const { user } = await requirePage();
  const waiting = user.new_email;
  if (!waiting) return { error: "There's no change waiting. Start again." };
  if (!(await emailChangeStartedHere(user.id, waiting))) return { error: "For your safety, please start again: tap Change and type your new email and password." };
  const c = await linkClientAsUser();
  if (!c) return { error: "Please log in again, then try." };
  const { error } = await c.auth.resend({ type: "email_change", email: waiting, options: { emailRedirectTo: linkTo("/dashboard/settings?changed=email") } });
  if (error) return emailError(error.message);
  await startEmailChange(user.id, waiting);
  return { message: `Sent again to ${maskEmail(waiting)}.`, sent: waiting };
}

/** Closing the window ends the change: the code stops working and they start again. */
export async function cancelEmailChange(): Promise<void> {
  await endEmailChange();
}

/**
 * A new page address. The old one stops working, so the form says so first.
 * Once every 21 days (the database checks too, migration 0008).
 */
export async function changeUsername(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const { supabase, page } = await requirePage();
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  if (username === page.username) return { error: "That is already your link." };
  const wait = nextLinkChange(page.username_changed_at);
  if (wait) return { error: `You can change your link again on ${dayMonth(wait)}.` };
  const check = await checkUsername(username);
  if (!check.ok) return { error: check.reason ?? "That link can't be used." };
  const { error } = await supabase.from("pages").update({ username }).eq("id", page.id);
  if (error) {
    if (error.code === "23505") return { error: "Someone already has that link." };
    if (/username_cooldown/.test(error.message)) return { error: `You can change your link once every ${LINK_EVERY_DAYS} days.` };
    return { error: error.message };
  }
  revalidatePath("/dashboard", "layout");
  return { message: `Saved. Share your new link from now on. You can change it again in ${LINK_EVERY_DAYS} days.` };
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
