/** Passwords people (and scripts) try first. A password on this list, or one close to it, is refused. */
const COMMON = new Set([
  "password", "password1", "password12", "password123", "passw0rd", "p@ssw0rd", "qwerty", "qwerty123", "qwertyuiop", "abc123", "abcd1234", "abcdefgh",
  "iloveyou", "letmein", "welcome", "welcome1", "welcome123", "admin123", "login123", "monkey", "dragon", "football", "master", "sunshine", "princess",
  "ghana", "ghana123", "nigeria", "nigeria123", "lagos123", "accra123", "kumasi", "naija", "blessing", "blessed", "godisgood", "jesus123", "godbless",
  "123456", "1234567", "12345678", "123456789", "1234567890", "11111111", "00000000", "88888888", "987654321", "123123123", "rinkbio", "rink1234",
]);

/**
 * Why a new password is too easy to guess, in plain words, or null when it is fine. Rules are few on purpose:
 * length is checked elsewhere; this only stops the passwords that are guessed in the first few tries.
 */
export function weakPassword(password: string, email = ""): string | null {
  const p = password.toLowerCase();
  if (COMMON.has(p) || COMMON.has(p.replace(/[^a-z0-9]/g, ""))) return "That password is too easy to guess. Try a few words you will remember.";
  if (/^(.)\1+$/.test(password)) return "Use more than one repeated character.";
  if (/^(0123456789|1234567890|abcdefghij|qwertyuiop)/.test(p) && new Set(p).size <= 10 && p.length <= 12) return "That password is too easy to guess. Try a few words you will remember.";
  const name = email.split("@")[0]?.toLowerCase().replace(/[^a-z0-9]/g, "") ?? "";
  if (name.length >= 4 && p.replace(/[^a-z0-9]/g, "").includes(name)) return "Don’t use your email name in your password.";
  return null;
}
