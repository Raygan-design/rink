import { dayLong, networkName, NETWORKS, receiptNumber, type Receipt } from "@/lib/billing";
import { money, type Currency } from "@/lib/currency";
import { maskPhone } from "@/lib/mask";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
const PLAN: Record<string, string> = { starter: "Starter", pro: "Pro", studio: "Pro" };

/** How the method shows on a receipt: card brand + last 4, or the network + a masked number. Never a full number. */
export function receiptMethod(r: Pick<Receipt, "method_label" | "method_kind" | "method_last4">): string {
  if (r.method_kind === "momo" && r.method_last4) {
    const net = NETWORKS.find((n) => r.method_label?.startsWith(n.name));
    return `${net ? networkName(net.brand) : "Mobile money"} ${maskPhone(`000000${r.method_last4}`)}`;
  }
  return r.method_label ?? "";
}

/** The lines on a receipt, in order. Plain facts only: no tax is claimed. */
export function receiptLines(r: Receipt, email: string): [string, string][] {
  const cur = (["GHS", "NGN", "USD"].includes(r.currency) ? r.currency : "USD") as Currency;
  const lines: [string, string][] = [
    ["From", "Rink (rinkbio.com)"],
    ["Receipt number", receiptNumber(r.receipt_no) || r.id.slice(0, 8).toUpperCase()],
    ["Date", dayLong(r.created_at)],
    ["Status", r.status === "paid" ? "Paid" : "Failed (not charged)"],
    ["Plan", `${PLAN[r.plan] ?? r.plan}, ${r.period}`],
  ];
  if (r.period_start && r.period_end) lines.push(["Plan period", `${dayLong(r.period_start)} to ${dayLong(r.period_end)}`]);
  lines.push(["Amount", money(cur, Number(r.amount))], ["Currency", r.currency]);
  const m = receiptMethod(r); if (m) lines.push(["Paid with", m]);
  if (email) lines.push(["Account", email]);
  lines.push(["Tax details", "Not included"]);
  return lines;
}

export function receiptHtml(r: Receipt, email: string): string {
  const rows = receiptLines(r, email).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Receipt ${esc(receiptNumber(r.receipt_no))} · Rink</title>
<style>body{font-family:Inter,Helvetica,Arial,sans-serif;color:#14130F;background:#F9FAFB;margin:0;padding:32px 16px}main{max-width:520px;margin:0 auto;background:#fff;border:1px solid #E9EAEB;border-radius:20px;padding:28px}h1{font-size:22px;margin:0 0 4px}p{color:#535862;font-size:13px;margin:0 0 20px}table{width:100%;border-collapse:collapse;font-size:14px}th{text-align:left;color:#535862;font-weight:500;padding:9px 12px 9px 0;vertical-align:top;width:40%}td{padding:9px 0;font-weight:600}tr+tr th,tr+tr td{border-top:1px solid #E9EAEB}button{margin-top:20px;min-height:44px;padding:0 18px;border-radius:12px;border:0;background:#14130F;color:#fff;font-weight:600;font-size:14px;cursor:pointer}@media print{body{background:#fff;padding:0}main{border:0}button{display:none}}</style></head>
<body><main><h1>Receipt</h1><p>Rink (rinkbio.com). Need a refund? Email support@rinkbio.com within 7 days of paying.</p><table>${rows}</table><button onclick="window.print()">Print or save as PDF</button></main></body></html>`;
}
