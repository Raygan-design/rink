export const REPORT_REASONS = ["Scam or phishing", "Malware or a harmful download", "Adult or illegal content", "Harassment or hate", "Spam", "Something else"] as const;

/** What can be reported. A short link can be paused by reports; the rest are always looked at by a person. */
export const REPORT_KINDS = ["link", "page", "form", "invoice"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

export const KIND_LABEL: Record<ReportKind, { noun: string; field: string; placeholder: string }> = {
  link: { noun: "short link", field: "Short link", placeholder: "rinkbio.com/l/abc123" },
  page: { noun: "page", field: "Page", placeholder: "rinkbio.com/username" },
  form: { noun: "form", field: "Form", placeholder: "rinkbio.com/f/form-name" },
  invoice: { noun: "invoice", field: "Invoice", placeholder: "rinkbio.com/i/abc123" },
};

/**
 * "rinkbio.com/l/abc", "https://rinkbio.com/f/x?y=1", "rinkbio.com/name" or a bare ending → a clean reference, or null.
 * Pure text work (no database), so the report page and the action share it.
 */
export function targetFrom(kind: ReportKind, input: string): string | null {
  const v = input.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^(www\.)?rinkbio\.com/, "").replace(/[?#].*$/, "").replace(/\/+$/, "");
  const bare = v.replace(/^\//, "");
  const prefix = kind === "link" ? "l" : kind === "form" ? "f" : kind === "invoice" ? "i" : null;
  let id = bare;
  if (prefix) {
    const m = bare.match(new RegExp(`^${prefix}/([^/]+)`));
    if (m) id = m[1];
    else if (bare.includes("/")) return null;
  } else {
    id = bare.split("/")[0];
  }
  const ok = kind === "link" ? /^[a-z0-9_-]{1,40}$/ : kind === "page" ? /^[a-z0-9._-]{1,40}$/ : /^[a-z0-9-]{3,60}$/;
  return ok.test(id) ? id : null;
}

export function kindFrom(v: unknown): ReportKind {
  return (REPORT_KINDS as readonly string[]).includes(String(v)) ? (String(v) as ReportKind) : "link";
}
