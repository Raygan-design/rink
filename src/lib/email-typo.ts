const DOMAINS = ["gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "icloud.com", "live.com", "yahoo.co.uk", "yahoo.co.za", "yahoo.co.ke", "yahoo.com.ng", "ymail.com", "mail.com", "aol.com", "msn.com", "proton.me", "protonmail.com"];
const ENDINGS = ["con", "cim", "vom", "xom", "comm", "cm", "ocm", "clm"];

/** Edit distance, small strings only. */
function distance(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** "ama@gmial.con" → "ama@gmail.com" when the domain looks like a slip of a well-known one, else null. */
export function suggestEmail(email: string): string | null {
  const m = /^([^\s@]+)@([^\s@]+)$/.exec(email.trim());
  if (!m) return null;
  const [, name, rawDomain] = m;
  const domain = rawDomain.toLowerCase();
  if (DOMAINS.includes(domain)) return null;
  // "gmail" with no ending, or a slipped ending
  const dot = domain.lastIndexOf(".");
  const host = dot < 0 ? domain : domain.slice(0, dot);
  const end = dot < 0 ? "" : domain.slice(dot + 1);
  const fixedEnd = !end || ENDINGS.includes(end) ? "com" : end;
  const tries = [domain, `${host}.${fixedEnd}`];
  // only the ending was wrong or missing ("gmail", "gmail.con")
  if (tries[1] !== domain && DOMAINS.includes(tries[1])) return `${name}@${tries[1]}`;
  for (const t of tries) for (const known of DOMAINS) if (t !== known && distance(t, known) <= 2 && Math.abs(t.length - known.length) <= 2) return `${name}@${known}`;
  return null;
}
