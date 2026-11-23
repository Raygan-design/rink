/**
 * One cell of a CSV file. Quotes are doubled. A cell that starts like a spreadsheet formula (= + - @) gets a
 * leading ' so Excel or Sheets show it as text and never run it: some of what we store (a place, a browser
 * name) comes from the visitor's own browser, so it is never trusted.
 */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const csvLine = (cells: unknown[]) => cells.map(csvCell).join(",") + "\r\n";
