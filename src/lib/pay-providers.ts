/**
 * Mobile money services and banks for the "Ways to pay you" picker on an invoice (Figma F5a-c).
 * The list starts with the owner's country; searching also finds the other countries here.
 * Anything not listed can still be typed by hand.
 */
export interface PayCountry { code: string; name: string; mobile: string[]; banks: string[] }

export const PAY_COUNTRIES: PayCountry[] = [
  { code: "GH", name: "Ghana",
    mobile: ["MTN Mobile Money", "Telecel Cash", "AirtelTigo Money"],
    banks: ["GCB Bank", "Absa Bank Ghana", "Ecobank Ghana", "Stanbic Bank Ghana", "Standard Chartered Ghana", "Fidelity Bank Ghana", "CalBank", "Zenith Bank Ghana", "Access Bank Ghana", "Republic Bank Ghana", "First National Bank Ghana", "Prudential Bank", "Consolidated Bank Ghana", "Societe Generale Ghana", "UBA Ghana", "GTBank Ghana", "Agricultural Development Bank", "National Investment Bank", "First Atlantic Bank", "OmniBSIC Bank", "Bank of Africa Ghana"] },
  { code: "NG", name: "Nigeria",
    mobile: ["OPay", "PalmPay", "Moniepoint", "Kuda", "Paga"],
    banks: ["Access Bank", "GTBank", "First Bank of Nigeria", "Zenith Bank", "UBA", "Stanbic IBTC", "Fidelity Bank Nigeria", "Sterling Bank", "Union Bank", "Wema Bank", "Polaris Bank", "FCMB", "Ecobank Nigeria", "Keystone Bank", "Providus Bank", "Standard Chartered Nigeria", "Citibank Nigeria", "Heritage Bank", "Jaiz Bank", "Unity Bank"] },
  { code: "KE", name: "Kenya",
    mobile: ["M-Pesa", "Airtel Money", "T-Kash"],
    banks: ["KCB Bank", "Equity Bank", "Co-operative Bank of Kenya", "Absa Bank Kenya", "Standard Chartered Kenya", "Stanbic Bank Kenya", "NCBA Bank", "I&M Bank", "Diamond Trust Bank", "Family Bank", "Sidian Bank", "Bank of Africa Kenya", "HF Group", "Ecobank Kenya"] },
  { code: "ZA", name: "South Africa",
    mobile: [],
    banks: ["Standard Bank", "FNB", "Absa Bank South Africa", "Nedbank", "Capitec", "Investec", "TymeBank", "Discovery Bank", "African Bank", "Bank Zero"] },
  { code: "UG", name: "Uganda",
    mobile: ["MTN Mobile Money", "Airtel Money"],
    banks: ["Stanbic Bank Uganda", "Centenary Bank", "DFCU Bank", "Absa Bank Uganda", "Equity Bank Uganda", "Standard Chartered Uganda", "Bank of Africa Uganda", "KCB Bank Uganda"] },
  { code: "TZ", name: "Tanzania",
    mobile: ["M-Pesa", "Mixx by Yas", "Airtel Money", "HaloPesa"],
    banks: ["CRDB Bank", "NMB Bank", "NBC Bank", "Stanbic Bank Tanzania", "Absa Bank Tanzania", "Equity Bank Tanzania", "Exim Bank Tanzania", "DTB Tanzania"] },
  { code: "RW", name: "Rwanda",
    mobile: ["MTN Mobile Money", "Airtel Money"],
    banks: ["Bank of Kigali", "I&M Bank Rwanda", "Equity Bank Rwanda", "KCB Bank Rwanda", "Access Bank Rwanda", "Ecobank Rwanda"] },
  { code: "CI", name: "Côte d'Ivoire",
    mobile: ["Orange Money", "MTN Mobile Money", "Moov Money", "Wave"],
    banks: ["Ecobank Côte d'Ivoire", "Société Générale Côte d'Ivoire", "NSIA Banque", "Bank of Africa Côte d'Ivoire", "SIB", "Coris Bank", "Banque Atlantique"] },
  { code: "SN", name: "Senegal",
    mobile: ["Orange Money", "Wave", "Free Money"],
    banks: ["CBAO", "Ecobank Sénégal", "Société Générale Sénégal", "BICIS", "Banque Atlantique Sénégal"] },
  { code: "CM", name: "Cameroon",
    mobile: ["MTN Mobile Money", "Orange Money"],
    banks: ["Afriland First Bank", "Ecobank Cameroon", "UBA Cameroon", "SCB Cameroun", "BICEC"] },
  { code: "ZM", name: "Zambia",
    mobile: ["MTN Mobile Money", "Airtel Money", "Zamtel Kwacha"],
    banks: ["Zanaco", "Stanbic Bank Zambia", "Absa Bank Zambia", "FNB Zambia", "Indo-Zambia Bank", "Standard Chartered Zambia"] },
  { code: "ZW", name: "Zimbabwe",
    mobile: ["EcoCash", "OneMoney", "InnBucks"],
    banks: ["CBZ Bank", "Stanbic Bank Zimbabwe", "FBC Bank", "NMB Bank Zimbabwe", "Steward Bank", "Ecobank Zimbabwe"] },
  { code: "ET", name: "Ethiopia",
    mobile: ["telebirr", "CBE Birr"],
    banks: ["Commercial Bank of Ethiopia", "Awash Bank", "Dashen Bank", "Bank of Abyssinia"] },
  { code: "EG", name: "Egypt",
    mobile: ["Vodafone Cash", "Orange Cash", "Etisalat Cash"],
    banks: ["CIB", "Banque Misr", "National Bank of Egypt", "QNB Egypt"] },
  { code: "MA", name: "Morocco",
    mobile: [],
    banks: ["Attijariwafa Bank", "Banque Populaire", "BMCE Bank of Africa", "CIH Bank"] },
  { code: "GB", name: "United Kingdom",
    mobile: [],
    banks: ["Barclays", "HSBC UK", "Lloyds Bank", "NatWest", "Monzo", "Starling Bank", "Santander UK"] },
  { code: "US", name: "United States",
    mobile: [],
    banks: ["Chase", "Bank of America", "Wells Fargo", "Citibank", "Capital One", "U.S. Bank"] },
];

/** Which country a money currency most likely means (the owner's country, as far as the invoice knows). */
const CURRENCY_COUNTRY: Record<string, string> = {
  GHS: "GH", NGN: "NG", KES: "KE", ZAR: "ZA", UGX: "UG", TZS: "TZ", RWF: "RW", XOF: "CI", XAF: "CM",
  ZMW: "ZM", USD: "US", GBP: "GB", ETB: "ET", EGP: "EG", MAD: "MA",
};
export const countryFor = (currency: string): PayCountry =>
  PAY_COUNTRIES.find((c) => c.code === CURRENCY_COUNTRY[currency]) ?? PAY_COUNTRIES[0];

export interface PayOption { name: string; country: string; here: boolean }

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/**
 * What to suggest while someone types. With nothing typed: just their own country's list.
 * Typed text: matches in their country first, then every other country.
 */
export function suggest(kind: "mobile_money" | "bank", home: PayCountry, query: string, limit = 8): PayOption[] {
  const q = norm(query);
  const pick = (c: PayCountry) => (kind === "bank" ? c.banks : c.mobile).map((name) => ({ name, country: c.name, here: c.code === home.code }));
  const mine = pick(home);
  if (!q) return mine;
  const hit = (o: PayOption) => norm(o.name).includes(q);
  const others = PAY_COUNTRIES.filter((c) => c.code !== home.code).flatMap(pick);
  const seen = new Set<string>();
  return [...mine.filter(hit), ...others.filter(hit)].filter((o) => (seen.has(o.name) ? false : (seen.add(o.name), true))).slice(0, limit);
}
