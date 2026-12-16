import { answerText, shownAnswer, type FormRow, type ResponseRow } from "@/lib/forms";
import { paidSoFar, round2, shownStatus, STATUS_LABEL, totals, type InvoiceRow } from "@/lib/invoices";
/**
 * One cell of a CSV file. Quotes are doubled. A cell that starts like a spreadsheet formula (= + - @) gets a
 * leading ' so Excel or Sheets show it as text and never run it: some of what we store (a place, a browser
 * name) comes from the visitor's own browser, so it is never trusted.
 */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v);
  // a phone number ("+233 24 123 4567") or a plain negative number ("-5") is kept as it is; anything else that starts like a formula is not
  const plain = /^\+\d[\d\s().-]*$/.test(s) || /^-\d+(\.\d+)?$/.test(s);
  if (!plain && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const csvLine = (cells: unknown[]) => cells.map(csvCell).join(",") + "\r\n";

// ───────────────────────── a form's answers as a spreadsheet

/** "2026-12-12 10:05" in the owner's time zone: sorts as a date in Sheets and Excel. */
export function csvWhen(iso: string, tz: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso)).replace(",", "");
  } catch { return iso; }
}

/**
 * The CSV of a form's answers: when it was sent, whether it was read (Yes/No), then one column per question.
 * Dates stay as 2026-12-12 and times as 10:00 so a spreadsheet can sort them; ratings are the number (1 to 5);
 * a file says its name and that it is downloaded from Answers (files are private, so there is no public link).
 */
export function formCsv(form: Pick<FormRow, "questions">, rows: ResponseRow[], tz: string): string {
  let body = csvLine([`Sent (${tz})`, "Read", ...form.questions.map((q) => q.label.trim() || "Untitled question")]);
  for (const r of rows) {
    body += csvLine([csvWhen(r.created_at, tz), r.read_at ? "Yes" : "No", ...form.questions.map((q) => {
      const a = r.answers[q.id];
      const t = answerText(a);
      if (!t) return "";
      if (q.type === "file") return `File: ${t} (download it from your Answers)`;
      if (q.type === "date" || q.type === "time" || q.type === "rating") return t;
      return shownAnswer(q, a);
    })]);
  }
  return body;
}

// ───────────────────────── invoices as a spreadsheet

/**
 * The CSV of every invoice, newest first: one line per invoice. Money is a plain number (no symbol, no thousands comma) in
 * its own currency, so a spreadsheet can add it up; the Currency column says which. Dates are 2026-12-12 so they sort.
 * "Still owed" is only filled for invoices that are waiting for money (sent, part paid, late); a draft or a cancelled one
 * owes nothing yet, and a paid one owes 0.
 */
export function invoicesCsv(invoices: InvoiceRow[], tz: string, today: string): string {
  let body = csvLine(["Number", "Status", "Client", "Client email", "Client phone", "Issued", "Due", `Sent (${tz})`, `Paid on (${tz})`, "Currency", "What for", "Subtotal", "Discount", "Tax", "Total", "Paid so far", "Still owed"]);
  for (const i of invoices) {
    const t = totals(i);
    const st = shownStatus(i, today);
    // an older invoice marked paid with no payment lines counts as paid in full
    const paid = i.status === "paid" && paidSoFar(i) === 0 ? t.total : paidSoFar(i);
    const waiting = st === "sent" || st === "overdue" || st === "part";
    body += csvLine([
      i.number, STATUS_LABEL[st], i.client?.name ?? "", i.client?.email ?? "", i.client?.phone ?? "",
      i.issue_date, i.due_date ?? "", i.sent_at ? csvWhen(i.sent_at, tz) : "", i.paid_at ? csvWhen(i.paid_at, tz) : "",
      i.currency, i.items.map((x) => x.title.trim()).filter(Boolean).join("; "),
      t.subtotal, t.discount, t.tax, t.total, paid,
      waiting ? round2(Math.max(0, t.total - paid)) : i.status === "paid" ? 0 : "",
    ]);
  }
  return body;
}
