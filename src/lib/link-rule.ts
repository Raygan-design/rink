/** Your link (username) can change once every 21 days (migration 0008 checks it too). */
export const LINK_EVERY_DAYS = 21;

/** The day the link can change again, or null when it can change now. */
export function nextLinkChange(changedAt?: string | null): Date | null {
  if (!changedAt) return null;
  const at = new Date(new Date(changedAt).getTime() + LINK_EVERY_DAYS * 86_400_000);
  return at.getTime() > Date.now() ? at : null;
}

/** "12 Dec" */
export const dayMonth = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
