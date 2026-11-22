import { randomInt } from "node:crypto";

/**
 * Invoice links (rinkbio.com/i/...) must not be guessable: anyone holding one can read the
 * invoice (client, amounts, how to pay). So every link is 10 random characters made with the
 * secure generator (31 letters and numbers, about 8 hundred trillion possibilities), never the
 * invoice number. It is short on purpose: rinkbio.com/i/k3m9x2qp4w
 * (Server-only: it uses node:crypto.)
 */
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export const PRIVATE_LINK_LENGTH = 10;

export function secureToken(len = PRIVATE_LINK_LENGTH) {
  let out = "";
  for (let i = 0; i < len; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

/** k3m9x2qp4w */
export const privateSlug = () => secureToken(PRIVATE_LINK_LENGTH);

/** Links made before this change ended in the invoice number (ayo-0014) or 4 random letters. */
export const isPrivateSlug = (slug: string) => (slug.split("-").pop() ?? "").length >= PRIVATE_LINK_LENGTH;
