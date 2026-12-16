"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkUsername } from "@/app/onboarding/actions";
import { emailChangeStartedHere, endEmailChange, startEmailChange } from "@/lib/email-change-flow";
import { BRAND } from "@/lib/brand";
import { dayMonth, LINK_EVERY_DAYS, nextLinkChange } from "@/lib/link-rule";
import { tooMany } from "@/lib/auth-limit";
import { weakPassword } from "@/lib/password-strength";
import { sendSecurityAlert } from "@/lib/security-alert";
import { looksLikeBackupCode } from "@/lib/backup-codes";
import { clearBackupCodes, replaceBackupCodes, spendBackupCode } from "@/lib/backup-codes-store";
import { canChangePref, cleanPrefs } from "@/lib/email-prefs";
import { maskEmail } from "@/lib/mask";
import { requirePage } from "@/lib/session";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { linkClient, linkTo } from "@/lib/supabase/links";
import { createClient } from "@/lib/supabase/server";
import { LOCKED_MESSAGE, PASSWORD_LOCKED_MESSAGE, takeTry } from "@/lib/attempts";
import { authSecret } from "@/lib/auth-secret";
import { forgetTrustedDevices } from "@/lib/trust-epoch";
import { notePendingLink } from "@/lib/pending-link";

/** `sent`: the email a change link just went to */
export interface SettingsState { error?: string; message?: string; sent?: string; /** the email that is now on the account */ changed?: string; /** two-step backup codes, shown once */ codes?: string[] }

export async function saveName(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const { supabase, page } = await requirePage();
  // whole characters only (an emoji is never cut in half), and invisible characters do not count as a name
  const name = Array.from(String(formData.get("name") ?? "").replace(/[\u200B-\u200F\u2060\uFEFF]/g, "").trim()).slice(0, 60).join("");
  if (!name) return { error: "Add your name or brand." };
  const { error } = await supabase.from("pages").update({ display_name: name }).eq("id", page.id);
  if (error) return { error: "That didn't save. Please try again." };
  revalidatePath("/dashboard", "layout");
  return { message: "Saved." };
}

/** "Show my page in Google": on by default. Off keeps the page out of the sitemap and sends noindex. */
export async function setSearchable(on: boolean): Promise<SettingsState> {
  const { supabase, page } = await requirePage();
  const { error } = await supabase.from("pages").update({ searchable: !!on }).eq("id", page.id);
  if (error) return { error: /searchable/i.test(error.message) ? "This isn't switched on yet. Try again soon." : (console.error("[settings] search switch:", error.message), "That didn't save. Please try again.") };
  revalidatePath("/dashboard/settings");
  revalidatePath(`/${page.username}`);
  return { message: on ? "Your page can be found in Google." : "Your page is hidden from Google." };
}

/** Settings → Notifications: one email switch. Only real, unlocked rows can change; everything is merged into the signed-in owner's own page row. */
export async function saveEmailPref(key: string, on: boolean): Promise<SettingsState> {
  if (typeof key !== "string" || typeof on !== "boolean" || !canChangePref(key)) return { error: "We don’t know that email setting. Refresh the page and try again." };
  const { supabase, page } = await requirePage();
  const next = { ...cleanPrefs(page.email_prefs), [key]: on };
  const { error } = await supabase.from("pages").update({ email_prefs: next }).eq("id", page.id).eq("owner", page.owner);
  if (error) return { error: /email_prefs/i.test(error.message) ? "This isn't switched on yet. Try again soon." : (console.error("[settings] email pref:", error.message), "That didn't save. Please try again.") };
  revalidatePath("/dashboard/settings");
  return { message: "Saved." };
}

export async function sendPasswordLink(): Promise<SettingsState> {
  const { user } = await requirePage();
  if (!user.email) return { error: "This account has no email address, so we can’t send a link. Write to support@rinkbio.com and we will help." };
  await notePendingLink(user.email);
  // the link works in any browser or app (see lib/supabase/links)
  const { error } = await linkClient().auth.resetPasswordForEmail(user.email, { redirectTo: linkTo("/reset-password") });
  // the same answer when Supabase says "ask again later", so this never tells more than it should
  if (error && !/rate|seconds|too many/i.test(error.message)) return { error: "That didn't work. Please try again in a minute." };
  return { message: `We sent a link to ${maskEmail(user.email)}. It works for 10 minutes.` };
}

/**
 * A new password, straight from Settings: no email needed while logged in.
 * If Supabase wants them to prove it's them first, it says so and they can
 * have a link emailed instead.
 */
/**
 * "Is it really them?": the account's current password, checked on a separate client so the login
 * stays as it is. Returns a message when it is wrong, or null. Used before anything that could lock
 * the owner out or end the account (change email, change password, delete account).
 */
async function wrongPassword(user: { id?: string; email?: string | null; last_sign_in_at?: string | null; identities?: { provider: string }[] | null }, password: string): Promise<string | null> {
  // a stolen session must not be able to guess the password: 5 tries a minute for this account
  if (user.id && (await tooMany("pw", 5, 60_000, user.id))) return "Too many tries. Please wait a minute and try again.";
  const hasPassword = (user.identities ?? []).some((i) => i.provider === "email");
  if (!hasPassword) {
    // signed up with Google: there is no password to ask for, so the proof is a fresh Google login (last 10 minutes)
    const at = user.last_sign_in_at ? Date.parse(user.last_sign_in_at) : 0;
    return Date.now() - at < 10 * 60_000 ? null : "For your safety, log in with Google again first. Tap \"Log in with Google again\", then come back and try.";
  }
  if (!password) return "Type your password, so we know it's you.";
  // the account locks for 15 minutes after 10 wrong passwords (shared by every server); a right one gives its try back
  const tries = await takeTry("pw", { userId: user.id }, 10);
  if (tries.locked) return PASSWORD_LOCKED_MESSAGE;
  const { error } = await linkClient().auth.signInWithPassword({ email: user.email ?? "", password });
  if (!error) { await tries.right(); return null; }
  if (/invalid/i.test(error.message)) await tries.wrong();
  else await tries.right();
  return /invalid/i.test(error.message) ? "That password isn't right." : /rate|too many|seconds/i.test(error.message) ? "Too many tries. Please wait a minute and try again." : "That didn't work. Please try again in a minute.";
}

export async function changePassword(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const { user } = await requirePage();
  const wrong = await wrongPassword(user, String(formData.get("current") ?? ""));
  if (wrong) return { error: wrong };
  const password = String(formData.get("password") ?? "");
  const again = String(formData.get("again") ?? "");
  if (password.length < 8) return { error: "Use at least 8 characters." };
  if (password.length > 72) return { error: "Use 72 characters or fewer." };
  const weak = weakPassword(password, user.email ?? undefined);
  if (weak) return { error: weak };
  if (password !== again) return { error: "The two passwords don't match." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password, data: { password_changed_at: new Date().toISOString() } });
  if (error) {
    if (/reauth|recent|nonce/i.test(error.message)) return { error: "For safety we need to check it's you. Use \"Email me a link instead\"." };
    if (/same|different from the old/i.test(error.message)) return { error: "That's your current password. Pick a new one." };
    return { error: "That didn't work. Please try again in a minute." };
  }
  await supabase.auth.signOut({ scope: "others" }).catch(() => {});
  // devices that were told "don't ask again" must ask for the two-step code again (this one keeps its place)
  await forgetTrustedDevices(user);
  sendSecurityAlert(user.email, "password_changed", { userId: user.id });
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
  if (await tooMany("emailchange", 8, 3_600_000, user.id)) return { error: "Too many tries. Please wait a while and try again." };
  // the "this change started here" cookie needs the server's own key: without it the change could never be finished
  if (!authSecret()) { console.error("[settings] email change refused: AUTH_SECRET is not set"); return { error: "Changing your email isn't available right now. Please contact support." }; }
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Type a full email, like you@example.com." };
  if (email === user.email) return { error: "That is already your email." };
  const wrong = await wrongPassword(user, password);
  if (wrong) return { error: wrong };
  const c = await linkClientAsUser();
  if (!c) return { error: "Please log in again, then try." };
  await notePendingLink(email);
  const { error } = await c.auth.updateUser({ email }, { emailRedirectTo: linkTo("/dashboard/settings?changed=email") });
  if (error) return emailError(error.message);
  await startEmailChange(user.id, email);
  // tell the OLD address now, while the real owner can still stop it
  sendSecurityAlert(user.email, "email_change_started", { newEmail: email, userId: user.id });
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
  const tries = await takeTry("email", { userId: user.id });
  if (tries.locked) return { error: LOCKED_MESSAGE };
  const { data, error } = await supabase.auth.verifyOtp({ email: waiting, token: code, type: "email_change" });
  if (error) {
    await tries.wrong();
    if (/rate|too many|seconds|security purposes/i.test(error.message)) return { error: "Too many tries. Please wait a minute and try again." };
    if (/expired|invalid|not found|incorrect/i.test(error.message)) return { error: "That code isn't right, or it has run out. Check it, or send a new one." };
    console.error("[settings] email code:", error.message);
    return { error: "That didn't work. Please try again in a minute." };
  }
  // with "Secure email change" on, the new address alone isn't enough: nothing has changed yet
  if (!data.session && data.user?.email !== waiting) return { error: "Your account needs one more code, sent to your old email address. Write to support@rinkbio.com and we will finish this for you." };
  await tries.right();
  await endEmailChange();
  // anyone else signed in on another device is signed out: whoever changes the email, the other devices must not stay in
  await supabase.auth.signOut({ scope: "others" }).catch(() => {});
  // "don't ask again" devices must type the two-step code again, whoever changed the email
  await forgetTrustedDevices(user);
  // tell BOTH addresses, with when and from what device: the old inbox is where the real owner sees a takeover,
  // the new one is where a reset link would now go
  sendSecurityAlert(user.email, "email_changed", { newEmail: waiting, to: "old", userId: user.id });
  sendSecurityAlert(waiting, "email_changed", { newEmail: waiting, to: "new" });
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
  await notePendingLink(waiting);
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
    if (/username_reserved/.test(error.message)) return { error: "That link was used by someone else recently and is kept for them for a while. Try another." };
    if (/username_cooldown/.test(error.message)) return { error: `You can change your link once every ${LINK_EVERY_DAYS} days.` };
    console.error("[settings] username:", error.message);
    return { error: "We couldn't change that. Try another name, or try again in a minute." };
  }
  revalidatePath("/dashboard", "layout");
  const back = dayMonth(new Date(Date.now() + LINK_EVERY_DAYS * 86_400_000));
  return { message: `Saved. Share your new link from now on. Your old link, ${BRAND.host}/${page.username}, no longer opens your page. We keep that name for you: you can change back to it from ${back}, and if you don't it becomes free for anyone a day later.` };
}

export async function deleteAccount(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const { user, page } = await requirePage();
  if (String(formData.get("confirm") ?? "").trim().toLowerCase() !== page.username) return { error: `Type ${page.username} to confirm.` };
  const wrong = await wrongPassword(user, String(formData.get("password") ?? ""));
  if (wrong) return { error: wrong };
  if (!hasAdmin()) return { error: "Deleting isn't available right now. Contact support." };
  const admin = createAdmin();
  // not deleted yet: the page is hidden at once and everything is removed for good after 14 days (daily job), unless the owner presses "Keep my account"
  const { data: marked, error } = await admin.from("pages").update({ delete_requested_at: new Date().toISOString() }).eq("owner", user.id).select("owner");
  // nothing was marked: do not say it is done
  if (error || !marked?.length) return { error: "We couldn't delete your account. Please try again, or write to support." };
  sendSecurityAlert(user.email, "account_deletion_scheduled", { userId: user.id });
  // every device is logged out, not just this one
  try { const supabase = await createClient(); await supabase.auth.signOut({ scope: "global" }); } catch { /* signed out or not, the page is hidden */ }
  redirect("/");
}


// ───────────────────────── two-step login (an authenticator app)
export type TwoStepStart = { ok: true; factorId: string; qr: string; secret: string } | { ok: false; error: string };

/** Starts setting up an authenticator app: the QR code and the key to type, until the first code proves it works. */
export async function startTwoStep(): Promise<TwoStepStart> {
  const { user } = await requirePage();
  if ((user.factors ?? []).some((f) => f.factor_type === "totp" && f.status === "verified")) return { ok: false, error: "Two-step login is already on." };
  const supabase = await createClient();
  // a set-up that was never finished would block a new one
  for (const f of user.factors ?? []) if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Rink ${Date.now()}`, issuer: "Rink" });
  if (error || !data) return { ok: false, error: /not enabled|disabled/i.test(error?.message ?? "") ? "Two-step login isn't switched on yet. Contact support." : (error?.message ?? "Couldn't start. Try again.") };
  return { ok: true, factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

/** The first code from the app: it proves the app is set up, and turns two-step login on. */
export async function finishTwoStep(factorId: string, codeText: string): Promise<SettingsState> {
  const { user } = await requirePage();
  const code = codeText.replace(/\D/g, "");
  if (code.length !== 6) return { error: "Type the 6 numbers from your authenticator app." };
  // only a set-up this account started
  if (!(user.factors ?? []).some((f) => f.id === factorId && f.status === "unverified")) return { error: "That set-up has run out. Close this window and start again." };
  const supabase = await createClient();
  const tries = await takeTry("mfa", { userId: user.id });
  if (tries.locked) return { error: LOCKED_MESSAGE };
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) await tries.wrong(); else await tries.right();
  if (error) return { error: /rate|too many|seconds/i.test(error.message) ? "Too many tries. Please wait a minute and try again." : "That code isn't right. The numbers change every 30 seconds, so type the newest ones." };
  sendSecurityAlert(user.email, "two_step_on", { userId: user.id });
  const codes = await replaceBackupCodes(user.id);
  revalidatePath("/dashboard/settings");
  return { message: "Two-step login is on.", codes: codes ?? undefined };
}

/**
 * Turning it off needs the password (if there is one) and a code: from the app, or one of the backup
 * codes when the phone is lost. A backup code works once, and the factor is then removed by the server
 * (a login made with a backup code is not "two-step proven", so the normal remove would be refused).
 */
export async function stopTwoStep(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const { user } = await requirePage();
  const factor = (user.factors ?? []).find((f) => f.factor_type === "totp" && f.status === "verified");
  if (!factor) return { error: "Two-step login is already off." };
  const wrong = await wrongPassword(user, String(formData.get("password") ?? ""));
  if (wrong) return { error: wrong };
  const typed = String(formData.get("code") ?? "");
  const appCode = typed.replace(/\D/g, "");
  if (looksLikeBackupCode(typed) && !/^\d{6}$/.test(appCode)) {
    if (await tooMany("backupoff", 8, 3_600_000, user.id)) return { error: "Too many tries. Please wait a while and try again." };
    if (!hasAdmin()) return { error: "That isn't available right now. Please try again later." };
    const tries = await takeTry("backup", { userId: user.id });
    if (tries.locked) return { error: LOCKED_MESSAGE };
    if (!(await spendBackupCode(user.id, typed))) { await tries.wrong(); return { error: "That code isn't right, or it has already been used." }; }
    await tries.right();
    const { error } = await createAdmin().auth.admin.mfa.deleteFactor({ id: factor.id, userId: user.id });
    if (error) return { error: "We couldn't turn it off. Please try again." };
  } else {
    if (appCode.length !== 6) return { error: "Type the 6 numbers from your authenticator app, or one of your backup codes." };
    const tries = await takeTry("mfa", { userId: user.id });
    if (tries.locked) return { error: LOCKED_MESSAGE };
    const supabase = await createClient();
    const { error: bad } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: appCode });
    if (bad) await tries.wrong(); else await tries.right();
    if (bad) return { error: /rate|too many|seconds/i.test(bad.message) ? "Too many tries. Please wait a minute and try again." : "That code isn't right. The numbers change every 30 seconds, so type the newest ones." };
    const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
    if (error) { console.error("[settings] two-step off:", error.message); return { error: "That didn't work. Please try again in a minute." }; }
  }
  await clearBackupCodes(user.id);
  sendSecurityAlert(user.email, "two_step_off", { userId: user.id });
  revalidatePath("/dashboard/settings");
  return { message: "Two-step login is off." };
}

/**
 * Makes ten new backup codes. The old ones stop working. Needs the password (if there is one) and a code: from the
 * app, or (phone lost) one of the unused backup codes, which is used up.
 */
export async function newBackupCodes(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const { user } = await requirePage();
  const factor = (user.factors ?? []).find((f) => f.factor_type === "totp" && f.status === "verified");
  if (!factor) return { error: "Turn on two-step login first." };
  const wrong = await wrongPassword(user, String(formData.get("password") ?? ""));
  if (wrong) return { error: wrong };
  const typed = String(formData.get("code") ?? "");
  const appCode = typed.replace(/\D/g, "");
  if (looksLikeBackupCode(typed) && !/^\d{6}$/.test(appCode)) {
    const tries = await takeTry("backup", { userId: user.id });
    if (tries.locked) return { error: LOCKED_MESSAGE };
    if (!(await spendBackupCode(user.id, typed))) { await tries.wrong(); return { error: "That code isn't right, or it has already been used." }; }
    await tries.right();
  } else {
    if (appCode.length !== 6) return { error: "Type the 6 numbers from your authenticator app, or one of your backup codes." };
    const tries = await takeTry("mfa", { userId: user.id });
    if (tries.locked) return { error: LOCKED_MESSAGE };
    const supabase = await createClient();
    const { error: bad } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: appCode });
    if (!bad) await tries.right();
    if (bad) { await tries.wrong(); return { error: /rate|too many|seconds/i.test(bad.message) ? "Too many tries. Please wait a minute and try again." : "That code isn't right. The numbers change every 30 seconds, so type the newest ones." }; }
  }
  const codes = await replaceBackupCodes(user.id);
  if (!codes) return { error: "We couldn't make new codes right now. Please try again." };
  sendSecurityAlert(user.email, "backup_codes_made", { userId: user.id });
  revalidatePath("/dashboard/settings");
  return { message: "New codes made.", codes };
}

/**
 * "Forget trusted devices": every browser that was told "don't ask again" asks for the two-step code next time.
 * This one stays as it is. Needs the password (or a fresh Google login), like the other security changes.
 */
export async function forgetDevices(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const { user } = await requirePage();
  const wrong = await wrongPassword(user, String(formData.get("password") ?? ""));
  if (wrong) return { error: wrong };
  if (!(await forgetTrustedDevices(user))) return { error: "That didn't work. Please try again in a minute." };
  revalidatePath("/dashboard/settings");
  return { message: "Done. Other devices will ask for the code next time." };
}

// ───────────────────────── phone number (a second way back into the account)

/** "024 123 4567" with a country code typed → "+233241234567". Needs the + and a country code. */
function cleanPhone(raw: string): string | null {
  const v = raw.trim().replace(/[\s().-]/g, "");
  return /^\+[1-9]\d{7,14}$/.test(v) ? v : null;
}

const phoneError = (m: string) =>
  /rate|too many|seconds|security purposes/i.test(m) ? "Too many tries. Please wait a minute and try again."
  : /provider|sms|twilio|not enabled|disabled|unsupported/i.test(m) ? "Texting codes isn't switched on yet. We are setting it up, please try again soon."
  : /already|registered|exists|taken/i.test(m) ? "That number is already used on another account."
  : m;

/** Step 1: the number, and the password (it becomes a way back into the account). A code is texted to it. */
export async function addPhone(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const { user } = await requirePage();
  const phone = cleanPhone(String(formData.get("phone") ?? ""));
  if (!phone) return { error: "Type the number with its country code, like +233 24 123 4567." };
  const wrong = await wrongPassword(user, String(formData.get("password") ?? ""));
  if (wrong) return { error: wrong };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ phone });
  if (error) return { error: phoneError(error.message) };
  return { message: "We texted a code.", sent: phone };
}

/** Step 2: the code from the text. The number is only added once it is right. */
export async function verifyPhone(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const { user } = await requirePage();
  const code = String(formData.get("code") ?? "").replace(/\D/g, "");
  if (code.length < 4 || code.length > 10) return { error: "Type the numbers from the text message." };
  const phone = user.new_phone || String(formData.get("phone") ?? "");
  if (!phone) return { error: "There's no number waiting. Start again." };
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ phone: phone.startsWith("+") ? phone : `+${phone}`, token: code, type: "phone_change" });
  if (error) return { error: /expired|invalid|not found|incorrect/i.test(error.message) ? "That code isn't right, or it has run out. Check it, or send a new one." : phoneError(error.message) };
  sendSecurityAlert(user.email, "phone_added", { userId: user.id });
  revalidatePath("/dashboard", "layout");
  return { message: "Your number is added.", changed: phone };
}

/** "Keep my account": cancels a deletion that was asked for (within the 14 days). */
export async function keepAccount(): Promise<void> {
  const { user } = await requirePage();
  if (hasAdmin()) await createAdmin().from("pages").update({ delete_requested_at: null }).eq("owner", user.id);
  revalidatePath("/dashboard", "layout");
}
