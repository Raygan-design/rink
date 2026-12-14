import "server-only";
import { headers } from "next/headers";
import { ensureCountry } from "@/lib/billing-server";
import { currencyForCountry, type Currency } from "@/lib/currency";

/** The currency of the owner's country (saved on the account, else where they are connecting from, else US dollars). */
export async function homeCurrency(userId: string): Promise<Currency> {
  const saved = await ensureCountry(userId).catch(() => null);
  return currencyForCountry(saved ?? (await headers()).get("x-vercel-ip-country"));
}
