"use server";

import { safeNext as safeNextPath } from "@/lib/safe-next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { makeTrust, TRUST_COOKIE, TRUST_DAYS } from "@/lib/trusted-device";
import { BRAND } from "@/lib/brand";
import { maskEmail } from "@/lib/mask";
import { looksLikeBackupCode } from "@/lib/backup-codes";
import { spendBackupCode } from "@/lib/backup-codes-store";
import { cameFromResetLink } from "@/lib/recovery";
import { notePendingLink } from "@/lib/pending-link";
import { forgetTrustedDevices } from "@/lib/trust-epoch";
import { sendSecurityAlert } from "@/lib/security-alert";
import { weakPassword } from "@/lib/password-strength";
import { SLOW_DOWN, tooMany } from "@/lib/auth-limit";
import { LOCKED_MESSAGE, PASSWORD_LOCKED_MESSAGE, takeTry } from "@/lib/attempts";
import { linkClient, linkTo } from "@/lib/supabase/links";
import { createClient, hasSupabase } from "@/lib/supabase/server";

/** `resend` is set when the email still needs confirming, so the form can offer a new link. */
export interface FormState { error?: string; message?: string; resend?: string; sent?: string; /** forgot password: what was typed, so the box keeps it */ email?: string }

/** A link name picked on the landing page. Only plain names get through. */
const cleanClaim = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").toLowerCase();
  return /^[a-z0-9._-]{3,30}$/.test(s) ? s : "";
};

/** Numbers typed on an Arabic or Persian keyboard (٠-٩, ۰-۹) become 0-9, then only digits are kept. */
const digitsOf = (v: string) => v.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/\D/g, "");
/** A password longer than 72 bytes is refused by the server, and one Arabic letter or emoji is 2 to 4 bytes. */
const tooLong = (v: string) => new TextEncoder().encode(v).length > 72;

const NOT_CONFIGURED: FormState = {
  error: "Supabase isn't set up yet. Add your keys to .env.local (see README).",
};

/** A real-looking email: one @, a domain of letters, numbers and dashes, and an ending of letters ("ama@gmail" or "a@b..com" is a typo). */
const EMAIL_OK = /^[^\s@]+@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;

/** A sign-in problem in plain words: our own wording, never the raw English from the server. */
const plainProblem = (m: string) => /rate|too many|seconds|security purposes/i.test(m) ? SLOW_DOWN : "That didn’t work. Please try again in a minute.";

const safeNext = (v: FormDataEntryValue | null) => {
  return safeNextPath(String(v ?? ""));
};

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  if (!hasSupabase()) return NOT_CONFIGURED;
  const email = String(formData.get("email") ?? "").trim();
  // a generous limit per address (many phones share one on a mobile network) and a tighter one per email
  if ((await tooMany("login", 40)) || (email && (await tooMany("loginemail", 10, 60_000, email)))) return { error: SLOW_DOWN };
  // 10 wrong passwords for one email in 15 minutes lock log-in for that email (same for every server, and the same
  // answer whether or not the email has an account). "Forgot password?" and Google are not affected.
  const tries = email ? await takeTry("pw", { key: email }, 10) : await takeTry("pw", {}, 10);
  if (tries.locked) return { error: PASSWORD_LOCKED_MESSAGE };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: String(formData.get("password") ?? ""),
  });
  if (!error || !/invalid login/i.test(error.message)) await tries.right();
  if (error) {
    if (/not confirmed/i.test(error.message)) {
      return { error: "Your email isn't confirmed yet. Check your inbox for the link, or send a new one.", resend: email };
    }
    if (/invalid login/i.test(error.message)) {
      return { error: "That email or password isn't right. Forgot it? Use “Forgot password?” below." };
    }
    return { error: plainProblem(error.message) };
  }
  redirect(safeNext(formData.get("next")));
}

export async function resendConfirmation(_: FormState, formData: FormData): Promise<FormState> {
  if (!hasSupabase()) return NOT_CONFIGURED;
  if (await tooMany("resend", 5)) return { error: SLOW_DOWN };
  const resendTo = String(formData.get("email") ?? "").trim();
  await notePendingLink(resendTo);
  // links from linkClient work in any browser or app (see lib/supabase/links)
  const { error } = await linkClient().auth.resend({
    type: "signup",
    email: resendTo,
    options: { emailRedirectTo: linkTo("/onboarding") },
  });
  if (error) return { error: plainProblem(error.message) };
  return { message: "Sent. Check your inbox (and spam) for a new code." };
}

/**
 * Confirms a sign-up with the code from the email, for people who open the email on another device
 * (the link only needs to be opened once, in any browser; the code works anywhere the sign-up screen is open).
 * Supabase sends 6 to 10 numbers depending on its settings, so any length from 6 to 10 is accepted.
 */
export async function verifySignupCode(_: FormState, formData: FormData): Promise<FormState> {
  if (!hasSupabase()) return NOT_CONFIGURED;
  const email = String(formData.get("email") ?? "").trim();
  const code = digitsOf(String(formData.get("code") ?? ""));
  if (!email || code.length < 6) return { error: "Type the numbers from the email." };
  // guessing someone's code is slowed down for the address it is tried from, and for the email it is tried on
  if ((await tooMany("signupcode", 20)) || (await tooMany("signupcodeemail", 8, 600_000, email))) return { error: "Too many tries. Please wait a minute, then try again." };
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: "signup" });
  if (error) return { error: /rate|too many|seconds/i.test(error.message) ? "Too many tries. Please wait a minute, then try again." : "That code isn't right, or it has run out." };
  // the picked link name is on the account (user_metadata.claim), so the next step finds it, same as the link does
  redirect("/onboarding");
}

export async function signup(_: FormState, formData: FormData): Promise<FormState> {
  if (!hasSupabase()) return NOT_CONFIGURED;
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { error: "Use at least 8 characters for your password." };
  if (tooLong(password)) return { error: "That password is too long. Use a shorter one." };
  const email = String(formData.get("email") ?? "").trim();
  const weak = weakPassword(password, email);
  if (weak) return { error: weak };
  // "ama@gmail" (no .com) would never get the confirm email
  if (!EMAIL_OK.test(email)) return { error: "Check your email. It should look like name@gmail.com." };
  // counted once the details look right, so typing mistakes don't use up the tries
  if (await tooMany("signup", 20)) return { error: SLOW_DOWN };
  const claim = cleanClaim(formData.get("claim"));
  // a plan picked on the landing page is kept on the account too, so it survives confirming in another browser
  const rawPlan = String(formData.get("plan") ?? "");
  const planPick = /^(starter|pro):(monthly|yearly)$/.test(rawPlan) ? rawPlan : "";
  // this browser asked for a link for this email (see lib/pending-link)
  await notePendingLink(email);
  // the confirm link works in any browser or app (see lib/supabase/links)
  const { data, error } = await linkClient().auth.signUp({
    email,
    password,
    // the picked name is kept on the account, so it is still there if they confirm on another phone
    options: { emailRedirectTo: linkTo("/onboarding"), data: { ...(claim ? { claim } : {}), ...(planPick ? { plan_interest: planPick } : {}) } },
  });
  if (error) {
    // the same screen whether or not the email is already on Rink, so this can't be used to find out who has an account
    if (/already registered/i.test(error.message)) return { sent: email };
    return { error: plainProblem(error.message) };
  }
  if (data.session) {
    // no confirming needed: log them in here
    const supabase = await createClient();
    await supabase.auth.setSession({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
    redirect("/onboarding");
  }
  // Supabase hides whether an email is taken; an empty identities list means it already exists
  // (shown as the same "check your email" screen: someone who already has an account can still log in or reset their password from there)
  return { sent: email };
}

export async function requestReset(_: FormState, formData: FormData): Promise<FormState> {
  if (!hasSupabase()) return NOT_CONFIGURED;
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL_OK.test(email)) return { error: "Type the email you signed up with.", email };
  if (await tooMany("reset", 5)) return { error: SLOW_DOWN, email };
  await notePendingLink(email);
  // the answer is the same whether or not an account uses this email, so nobody can use this to find out who is on Rink
  // the reset link works in any browser or app (see lib/supabase/links)
  const { error } = await linkClient().auth.resetPasswordForEmail(email, { redirectTo: linkTo("/reset-password") });
  // Supabase's "ask again later" reply only happens for emails that have an account, so it gets the same answer as everyone else
  if (error && !/rate|seconds|too many/i.test(error.message)) return { error: "That didn’t work. Please try again in a minute.", email };
  return { message: `If an account uses ${maskEmail(email)}, a reset link is on its way. Check your spam folder too.` };
}

export async function updatePassword(_: FormState, formData: FormData): Promise<FormState> {
  if (!hasSupabase()) return NOT_CONFIGURED;
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { error: "Use at least 8 characters." };
  if (tooLong(password)) return { error: "That password is too long. Use a shorter one." };
  if (password !== String(formData.get("confirm") ?? "")) return { error: "The two passwords don't match." };
  const supabase = await createClient();
  const weak = weakPassword(password, (await supabase.auth.getUser()).data.user?.email ?? undefined);
  if (weak) return { error: weak };
  if (!(await cameFromResetLink(supabase))) return { error: "This reset link has run out. Ask for a new one from Forgot password." };
  // remember when, for "Last changed 3 weeks ago" in Settings
  const { error } = await supabase.auth.updateUser({ password, data: { password_changed_at: new Date().toISOString() } });
  if (error) return { error: /weak|characters|should contain|same/i.test(error.message) ? "Choose a stronger password: at least 8 characters, and not one you used before." : plainProblem(error.message) };
  // a reset is usually done because something felt wrong: sign every other device out, and tell the owner
  await supabase.auth.signOut({ scope: "others" }).catch(() => {});
  const { data: who } = await supabase.auth.getUser();
  // "don't ask again" devices must type the two-step code again (this browser keeps its place)
  if (who.user) await forgetTrustedDevices(who.user);
  if (who.user?.email) sendSecurityAlert(who.user.email, "password_changed", { userId: who.user.id });
  redirect("/dashboard");
}

export async function signInWithGoogle(formData: FormData) {
  if (!hasSupabase()) redirect("/login?error=google");
  const supabase = await createClient();
  // new accounts go to setup with the picked name; existing ones are sent on to the dashboard from there
  const claim = cleanClaim(formData.get("claim"));
  const asked = safeNext(formData.get("next"));
  const next = claim ? `/onboarding?claim=${claim}` : asked;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${BRAND.siteUrl}/auth/callback?next=${encodeURIComponent(next)}` },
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

/** A fresh Google login for someone who has no password: it is how we know it is them before the email changes or the account is deleted. */
export async function reloginGoogle() {
  if (!hasSupabase()) redirect("/dashboard/settings");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${BRAND.siteUrl}/auth/callback?next=/dashboard/settings`, queryParams: { prompt: "login" } },
  });
  if (error || !data.url) redirect("/dashboard/settings?error=google");
  redirect(data.url);
}

/**
 * The second step of logging in when two-step login is on: the 6 numbers from the authenticator app.
 * Works out which factor to check from the logged-in account itself (never from the form).
 */
export async function verifyLoginCode(_: FormState, formData: FormData): Promise<FormState> {
  if (!hasSupabase()) return NOT_CONFIGURED;
  if (await tooMany("mfa", 10)) return { error: SLOW_DOWN };
  const code = digitsOf(String(formData.get("code") ?? ""));
  if (code.length !== 6) return { error: "Type the 6 numbers from your authenticator app." };
  const supabase = await createClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const factor = factors?.totp?.[0];
  if (!factor) redirect(safeNext(formData.get("next")));
  const { data: { user: who } } = await supabase.auth.getUser();
  const tries = who ? await takeTry("mfa", { userId: who.id }) : null;
  if (tries?.locked) return { error: LOCKED_MESSAGE };
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (!error) await tries?.right();
  if (error) {
    await tries?.wrong();
    if (/rate|too many|seconds/i.test(error.message)) return { error: "Too many tries. Please wait a minute and try again." };
    return { error: "That code isn't right. The numbers change every 30 seconds, so type the newest ones." };
  }
  // "don't ask again on this device": a signed cookie for this account, for 30 days
  if (formData.get("trust") === "on") {
    const { data: { user } } = await supabase.auth.getUser();
    const value = user ? await makeTrust(user.id, factor.id) : "";
    if (value) (await cookies()).set(TRUST_COOKIE, value, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: TRUST_DAYS * 86400 });
  }
  redirect(safeNext(formData.get("next")));
}

/**
 * The way in when the phone is lost: one of the backup codes made when two-step login was turned on.
 * Each works once. It lets this browser in for a day (the same signed cookie as "don't ask again"), and the
 * owner gets a "was this you?" email. From Settings they can turn two-step login off and on again with a new phone.
 */
export async function verifyBackupLogin(_: FormState, formData: FormData): Promise<FormState> {
  if (!hasSupabase()) return NOT_CONFIGURED;
  if (await tooMany("backup", 8)) return { error: SLOW_DOWN };
  const typed = String(formData.get("backup") ?? "");
  if (!looksLikeBackupCode(typed)) return { error: "Type one of your backup codes. It looks like K7QX2-M9HPD." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const factor = factors?.totp?.[0];
  if (!factor) redirect(safeNext(formData.get("next")));
  const tries = await takeTry("backup", { userId: user.id });
  if (tries.locked) return { error: LOCKED_MESSAGE };
  if (!(await spendBackupCode(user.id, typed))) { await tries.wrong(); return { error: "That code isn't right, or it has already been used." }; }
  await tries.right();
  const value = await makeTrust(user.id, factor.id, 1);
  if (value) (await cookies()).set(TRUST_COOKIE, value, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 86400 });
  sendSecurityAlert(user.email, "backup_code_used", { userId: user.id });
  redirect(safeNext(formData.get("next")));
}

// ───────────────────────── forgot password, by text message

/** "+233 24 123 4567" → "+233241234567", or null when it is not a full number with a country code. */
const toPhone = (raw: string) => { const v = raw.trim().replace(/[\s().-]/g, ""); return /^\+[1-9]\d{7,14}$/.test(v) ? v : null; };

/**
 * Step 1: text a code to the number on the account. The answer is the same whether or not an
 * account has that number, so nobody can use this to find out who is on Rink.
 */
export async function requestPhoneReset(_: FormState, formData: FormData): Promise<FormState> {
  // texting a code is switched off (it costs money per text): nothing here may run until it is switched on and limited
  if (process.env.PHONE_RESET !== "on") return { error: "Resetting by text isn't available. Use the email link." };
  if (!hasSupabase()) return NOT_CONFIGURED;
  if (await tooMany("sms", 3, 3_600_000)) return { error: SLOW_DOWN };
  const phone = toPhone(String(formData.get("phone") ?? ""));
  if (!phone) return { error: "Type your number with its country code, like +233 24 123 4567." };
  const { error } = await linkClient().auth.signInWithOtp({ phone, options: { shouldCreateUser: false } });
  if (error && /rate|too many|seconds|security purposes/i.test(error.message)) return { error: "Too many tries. Please wait a minute and try again." };
  if (error && /provider|sms|twilio|not enabled|disabled|unsupported/i.test(error.message)) return { error: "Texting codes isn't switched on yet. Please use your email instead." };
  return { message: "If that number is on an account, a code is on its way.", sent: phone };
}

/** Step 2: the code. Right: log in with it and go on to choose a new password (two-step login, if on, is still asked for). */
export async function verifyPhoneReset(_: FormState, formData: FormData): Promise<FormState> {
  if (process.env.PHONE_RESET !== "on") return { error: "Resetting by text isn't available. Use the email link." };
  if (!hasSupabase()) return NOT_CONFIGURED;
  if (await tooMany("smscode", 10)) return { error: SLOW_DOWN };
  const phone = toPhone(String(formData.get("phone") ?? ""));
  const code = digitsOf(String(formData.get("code") ?? ""));
  if (!phone || code.length < 4) return { error: "Type the numbers from the text message.", sent: phone ?? undefined };
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ phone, token: code, type: "sms" });
  if (error) return { error: /rate|too many|seconds/i.test(error.message) ? "Too many tries. Please wait a minute and try again." : "That code isn't right, or it has run out.", sent: phone };
  redirect("/reset-password");
}
