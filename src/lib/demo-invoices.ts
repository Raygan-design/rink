import { addDays, cleanBilling, todayISO, type Billing, type ClientRow, type InvoiceItem, type InvoiceRow, type PaidBy } from "@/lib/invoices";

/** Sample invoices so the invoicing screens can be previewed without a database (local /demo routes only). */

const today = todayISO();
const ago = (n: number) => addDays(today, -n);
const at = (iso: string) => `${iso}T10:00:00.000Z`;

export const DEMO_BILLING: Required<Billing> = cleanBilling({
  tagline: "Photographer · Accra",
  currency: "GHS",
  dueDays: 14,
  pay: [
    { id: "mtn", kind: "mobile_money", label: "MTN Mobile Money", details: "024 *** **** · Zuri Bloom" },
    { id: "absa", kind: "bank", label: "Absa bank transfer", details: "**** *** *** · Zuri Bloom" },
    { id: "telecel", kind: "mobile_money", label: "Telecel Cash", details: "020 *** ****" },
    { id: "link", kind: "link", label: "Pay online", details: "paystack.com/pay/zuribloom" },
  ],
});

export const DEMO_OWNER = { name: "Zuri Bloom", tagline: "Photographer · Accra", avatar: null };

const client = (id: string, name: string, email: string, phone: string, since: number): ClientRow =>
  ({ id, owner: "demo", name, email, phone, note: "", created_at: at(ago(since)) });

export const DEMO_CLIENTS: ClientRow[] = [
  client("kwame", "Kwame Studios", "kwame@studios.gh", "233245550192", 160),
  client("zenith", "Zenith Media", "accounts@zenith.media", "", 120),
  client("ama", "Ama Boateng", "ama@boateng.co", "", 90),
  client("lagos", "Lagos Beats", "hello@lagosbeats.ng", "", 60),
  client("serwaa", "Serwaa Events", "hello@serwaaevents.com", "", 2),
];

let k = 0;
const item = (title: string, qty: number, price: number): InvoiceItem => ({ id: `i${++k}`, title, qty, price });
const pay = (invoice_id: string, amount: number, daysAgo: number, method: PaidBy = "mobile_money") =>
  ({ id: `p${++k}`, invoice_id, amount, paid_on: ago(daysAgo), method, note: "", created_at: at(ago(daysAgo)) });

function inv(o: Partial<InvoiceRow> & { id: string; number: string; client_id: string; items: InvoiceItem[]; made: number }): InvoiceRow {
  const c = DEMO_CLIENTS.find((x) => x.id === o.client_id)!;
  return {
    owner: "demo", slug: `zuribloom-${o.number.slice(-4)}`, status: "sent", currency: "GHS",
    issue_date: ago(o.made), due_date: addDays(ago(o.made), 14), discount: 0, tax_percent: 0, deposit_percent: 0,
    note: "Thank you! Please use the invoice number as the reference.", pay_ids: ["mtn", "absa"],
    sent_at: at(ago(o.made)), first_seen_at: null, views: 0, paid_at: null, cancelled_at: null, client_says_paid_at: null,
    created_at: at(ago(o.made)), payments: [],
    ...o,
    client: { id: c.id, name: c.name, email: c.email, phone: c.phone },
  } as InvoiceRow;
}

export function demoInvoices(): InvoiceRow[] {
  k = 0;
  return [
    inv({ id: "inv13", number: "INV-0013", client_id: "serwaa", status: "draft", made: 0, sent_at: null, deposit_percent: 50,
      items: [item("Birthday shoot · full day", 1, 500), item("Edited photos", 20, 10), item("Printed album", 1, 200)],
      note: "Thank you! Half now and half on the day is fine." }),
    inv({ id: "inv14", number: "INV-0014", client_id: "zenith", made: 5, first_seen_at: at(ago(4)), views: 1,
      items: [item("Wedding teaser film", 1, 1000)], payments: [pay("inv14", 400, 3)], auto_remind: true, reminder_log: [] }),
    inv({ id: "inv12", number: "INV-0012", client_id: "kwame", made: 8, first_seen_at: at(ago(7)), views: 2, client_says_paid_at: at(ago(1)), client_paid_amount: 1800, client_paid_ref: "MTN 8841",
      items: [item("Brand shoot · two looks", 1, 1500), item("Retouched photos", 10, 30)] }),
    inv({ id: "inv11", number: "INV-0011", client_id: "zenith", made: 18, first_seen_at: at(ago(17)), views: 3,
      items: [item("Logo animation · 15 seconds", 1, 450), item("Extra revision", 1, 100), item("Social cut-downs", 2, 25)] }),
    inv({ id: "inv10", number: "INV-0010", client_id: "ama", made: 12, status: "paid", paid_at: at(ago(6)), first_seen_at: at(ago(11)), views: 1,
      items: [item("Photo edits", 15, 30)], payments: [pay("inv10", 450, 6)] }),
    inv({ id: "inv9", number: "INV-0009", client_id: "lagos", made: 20, status: "paid", currency: "NGN", paid_at: at(ago(10)),
      items: [item("Studio session", 1, 220000)], payments: [pay("inv9", 220000, 10, "bank")] }),
    inv({ id: "inv8", number: "INV-0008", client_id: "kwame", made: 30, status: "paid", paid_at: at(ago(16)),
      items: [item("Deposit · brand shoot", 1, 1200)], payments: [pay("inv8", 1200, 16)] }),
    inv({ id: "inv7", number: "INV-0007", client_id: "ama", made: 45, status: "paid", paid_at: at(ago(33)),
      items: [item("Headshots", 3, 300)], payments: [pay("inv7", 450, 40), pay("inv7", 450, 33, "cash")] }),
    inv({ id: "inv6", number: "INV-0006", client_id: "zenith", made: 70, status: "paid", paid_at: at(ago(52)),
      items: [item("Event coverage", 1, 2600)], payments: [pay("inv6", 2600, 52, "bank")] }),
    inv({ id: "inv5", number: "INV-0005", client_id: "kwame", made: 100, status: "paid", paid_at: at(ago(93)),
      items: [item("Product photos", 32, 200)], payments: [pay("inv5", 6400, 93, "bank")] }),
    inv({ id: "inv2", number: "INV-0002", client_id: "kwame", made: 150, status: "paid", paid_at: at(ago(141)),
      items: [item("Event coverage", 1, 4800)], payments: [pay("inv2", 4800, 141)] }),
  ];
}
