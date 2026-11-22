import { randomInt } from "node:crypto";

/**
 * Invoice links (rinkbio.com/i/...) must not be guessable: anyone holding one can read the
 * invoice (client, amounts, how to pay). So every link is 12 random characters made with the
 * secure generator (31 letters and numbers: about 790 quadrillion possibilities), never the
 * invoice number: rinkbio.com/i/k3m9x2qp4wzc
 *
 * Only letters and numbers on purpose. A web address can safely carry just those and - _ ; symbols
 * like # ? & % / break links or get rewritten by WhatsApp and email apps. Strength comes from the
 * length, not from odd characters. Lowercase only, with look-alikes (l, o, 0, 1, i) left out, so a
 * link is easy to read out or retype, and so it fits the database rule for slugs.
 * (Server-only: it uses node:crypto.)
 */
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export const PRIVATE_LINK_LENGTH = 12;
/** The shortest private link: 10-character ones were made for a short while and still count as private. */
const MIN_PRIVATE_LENGTH = 10;

export function secureToken(len = PRIVATE_LINK_LENGTH) {
  let out = "";
  for (let i = 0; i < len; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

/** k3m9x2qp4wzc */
export const privateSlug = () => secureToken(PRIVATE_LINK_LENGTH);

/** Links made before this change ended in the invoice number (ayo-0014) or 4 random letters. */
export const isPrivateSlug = (slug: string) => (slug.split("-").pop() ?? "").length >= MIN_PRIVATE_LENGTH;
