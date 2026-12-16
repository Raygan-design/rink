/**
 * The little "Done" notice after an action that sends you to another screen (delete an invoice,
 * remove a client...). The action adds ?done=<key> to the address; DoneToast (in the dashboard frame)
 * looks the key up here, shows the words for a few seconds and takes it out of the address.
 * Only keys from this list are ever shown, so a made-up link can't put its own words on screen.
 */
export const DONE: Record<string, (n: number) => string> = {
  "invoice-deleted": () => "Invoice deleted",
  "invoices-deleted": (n) => (n === 1 ? "Invoice deleted" : `${n} invoices deleted`),
  "invoice-cancelled": () => "Invoice cancelled",
  "invoice-reopened": () => "Invoice reopened",
  "invoice-unsent": () => "Back to a draft. Your client can't open the link until you send it again.",
  "invoice-copied": () => "Copied as a new draft",
  "payment-removed": () => "Payment removed",
  "paid-claim-cleared": () => "Marked as not paid yet",
  "client-added": () => "Client added",
  "client-saved": () => "Client saved",
  "client-deleted": () => "Client deleted",
  "link-created": () => "Short link created",
  "link-saved": () => "Link saved",
  "link-renamed": () => "Link renamed",
  "link-on": () => "Link switched on",
  "link-off": () => "Link switched off",
  "link-deleted": () => "Link deleted",
  "form-deleted": () => "Form deleted",
  "form-copied": () => "Copied as a new form",
  "place-added": () => "Place added",
  "place-removed": () => "Place removed",
};

/** Adds the notice to an address (which may already have a ? part). */
export function withDone(path: string, key: keyof typeof DONE | string, n?: number) {
  const add = `done=${encodeURIComponent(key)}${n ? `&n=${n}` : ""}`;
  return `${path}${path.includes("?") ? "&" : "?"}${add}`;
}
