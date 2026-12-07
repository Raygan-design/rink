/**
 * Where to send someone after signing in. Only a path on this site is allowed.
 * Browsers treat "/\evil.com" and "/<tab>/evil.com" like "//evil.com", so those are refused too.
 */
export function safeNext(raw: string | null | undefined, fallback = "/dashboard"): string {
  const s = String(raw ?? "");
  if (!s.startsWith("/") || s.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(s)) return fallback;
  try {
    const u = new URL(s, "https://rink.invalid");
    if (u.origin !== "https://rink.invalid") return fallback;
  } catch {
    return fallback;
  }
  return s;
}
