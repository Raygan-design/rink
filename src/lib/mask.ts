/**
 * Hiding part of an email or phone number on screen.
 *
 * The rule: on any screen someone can reach before they are logged in
 * (sign up, check your email, log in, forgot password, resend links), or
 * that confirms something was sent, show the address partly hidden. People
 * still recognise their own, but someone looking over their shoulder, or
 * at a shared screen, doesn't get it. Screens inside the dashboard, where
 * the owner is logged in and looking at their own account, show it in full.
 *
 *   maskEmail("teamraygan@gmail.com") -> "te•••••an@gmail.com"
 *   maskEmail("ab@x.io")              -> "a•@x.io"
 *   maskPhone("024 123 4567")         -> "••• ••• 4567"
 */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1) return email;
  // whole characters, so an emoji or a non-Latin letter is never cut in half
  const chars = Array.from(email.slice(0, at)), domain = email.slice(at);
  if (chars.length <= 2) return `${chars[0]}•${domain}`;
  if (chars.length <= 4) return `${chars[0]}${"•".repeat(chars.length - 1)}${domain}`;
  const keep = chars.length >= 8 ? 2 : 1;
  return `${chars.slice(0, keep).join("")}${"•".repeat(Math.min(5, chars.length - keep * 2))}${chars.slice(-keep).join("")}${domain}`;
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7) return phone;
  return `••• ••• ${digits.slice(-4)}`;
}
