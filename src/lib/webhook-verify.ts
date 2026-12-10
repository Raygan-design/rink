import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Ready for the payment provider's webhook (Paystack signs with HMAC-SHA512 of the RAW body, header
 * `x-paystack-signature`). There is no webhook route yet. Rules for the route when it is built:
 *  1. Verify the signature on the raw body (request.text(), before JSON.parse) with verifySignature. Refuse otherwise.
 *  2. Re-check the payment with the provider's API (GET /transaction/verify/:reference) and trust only that answer.
 *  3. The reference must be one we made (readReference) and bound to that user, plan and period; never take the
 *     user id, plan or price from the webhook body.
 *  4. The amount and currency must equal what we asked for (amountMatches): chargeFor(plan, currency, period),
 *     or the upgrade difference we stored.
 *  5. Record it with the SQL charge_period using the reference as the idempotency key, so a repeated webhook
 *     does nothing the second time. Answer 200 quickly; never charge or email inside a retry loop.
 */

const safeEq = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** True when `header` is the hex HMAC-SHA512 of `rawBody` with `secret`. */
export function verifySignature(rawBody: string | Buffer, header: string | null | undefined, secret: string): boolean {
  if (!header || !secret) return false;
  const want = createHmac("sha512", secret).update(rawBody).digest("hex");
  return safeEq(want, header.trim().toLowerCase());
}

const sign = (body: string, secret: string) => createHmac("sha256", secret).update(body).digest("base64url").slice(0, 22);

/**
 * A payment reference tied to one user, plan and period, signed so nobody can make one for someone else:
 * rk_<plan>_<period>_<userId>_<nonce>_<sig>. Store it before sending the person to the provider.
 */
export function bindReference(userId: string, plan: string, period: string, secret: string, nonce = randomBytes(6).toString("hex")): string {
  if (!/^[a-z]+$/.test(plan) || !/^[a-z]+$/.test(period) || !/^[0-9a-f-]{36}$/i.test(userId)) throw new Error("bad reference parts");
  const body = `rk_${plan}_${period}_${userId}_${nonce}`;
  return `${body}_${sign(body, secret)}`;
}

/** The parts of a reference we made, or null if it was changed or isn't ours. */
export function readReference(ref: string, secret: string): { userId: string; plan: string; period: string } | null {
  const m = /^rk_([a-z]+)_([a-z]+)_([0-9a-f-]{36})_([0-9a-f]+)_([A-Za-z0-9_-]{22})$/i.exec(ref ?? "");
  if (!m || !secret) return null;
  const body = `rk_${m[1]}_${m[2]}_${m[3]}_${m[4]}`;
  return safeEq(sign(body, secret), m[5]) ? { plan: m[1], period: m[2], userId: m[3] } : null;
}

/** Providers send the smallest unit (pesewas, cents). */
export const amountMatches = (expected: number, currency: string, got: { amount: number; currency: string }) =>
  got.currency?.toUpperCase() === currency.toUpperCase() && Math.round(expected * 100) === Math.round(got.amount);
