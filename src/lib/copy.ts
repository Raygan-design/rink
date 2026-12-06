/** Copies text to the clipboard. Tries the modern way, then the old way that works where that is blocked. */
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* try the old way */ }
  try {
    const t = document.createElement("textarea");
    t.value = text;
    t.setAttribute("readonly", "");
    t.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.append(t);
    t.select();
    const ok = document.execCommand("copy");
    t.remove();
    return ok;
  } catch { return false; }
}

/** Like copyText, but throws when nothing could be copied, so callers can keep their try/catch. */
export async function copyOrThrow(text: string): Promise<void> {
  if (!(await copyText(text))) throw new Error("Couldn't copy");
}
