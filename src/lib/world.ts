/**
 * Every country and its everyday currency, and the world's currencies (names and symbols from the browser's own
 * tables, so nothing here has to be kept up to date by hand). No database, so it can be used anywhere.
 *
 * Used by: the country list in Settings, the currency choices on an invoice, and the prices on the landing page.
 */

/** "ISO country code:currency code". Euro countries, CFA franc countries and the East Caribbean dollar share a currency. */
const PAIRS = `AF:AFN,AL:ALL,DZ:DZD,AD:EUR,AO:AOA,AG:XCD,AR:ARS,AM:AMD,AU:AUD,AT:EUR,AZ:AZN,BS:BSD,BH:BHD,BD:BDT,BB:BBD,BY:BYN,BE:EUR,BZ:BZD,BJ:XOF,BT:BTN,BO:BOB,BA:BAM,BW:BWP,BR:BRL,BN:BND,BG:BGN,BF:XOF,BI:BIF,CV:CVE,KH:KHR,CM:XAF,CA:CAD,CF:XAF,TD:XAF,CL:CLP,CN:CNY,CO:COP,KM:KMF,CG:XAF,CD:CDF,CR:CRC,CI:XOF,HR:EUR,CU:CUP,CY:EUR,CZ:CZK,DK:DKK,DJ:DJF,DM:XCD,DO:DOP,EC:USD,EG:EGP,SV:USD,GQ:XAF,ER:ERN,EE:EUR,SZ:SZL,ET:ETB,FJ:FJD,FI:EUR,FR:EUR,GA:XAF,GM:GMD,GE:GEL,DE:EUR,GH:GHS,GR:EUR,GD:XCD,GT:GTQ,GN:GNF,GW:XOF,GY:GYD,HT:HTG,HN:HNL,HK:HKD,HU:HUF,IS:ISK,IN:INR,ID:IDR,IR:IRR,IQ:IQD,IE:EUR,IL:ILS,IT:EUR,JM:JMD,JP:JPY,JO:JOD,KZ:KZT,KE:KES,KI:AUD,KW:KWD,KG:KGS,LA:LAK,LV:EUR,LB:LBP,LS:LSL,LR:LRD,LY:LYD,LI:CHF,LT:EUR,LU:EUR,MO:MOP,MG:MGA,MW:MWK,MY:MYR,MV:MVR,ML:XOF,MT:EUR,MH:USD,MR:MRU,MU:MUR,MX:MXN,FM:USD,MD:MDL,MC:EUR,MN:MNT,ME:EUR,MA:MAD,MZ:MZN,MM:MMK,NA:NAD,NR:AUD,NP:NPR,NL:EUR,NZ:NZD,NI:NIO,NE:XOF,NG:NGN,MK:MKD,NO:NOK,OM:OMR,PK:PKR,PW:USD,PS:ILS,PA:PAB,PG:PGK,PY:PYG,PE:PEN,PH:PHP,PL:PLN,PT:EUR,PR:USD,QA:QAR,RO:RON,RU:RUB,RW:RWF,KN:XCD,LC:XCD,VC:XCD,WS:WST,SM:EUR,ST:STN,SA:SAR,SN:XOF,RS:RSD,SC:SCR,SL:SLE,SG:SGD,SK:EUR,SI:EUR,SB:SBD,SO:SOS,ZA:ZAR,KR:KRW,SS:SSP,ES:EUR,LK:LKR,SD:SDG,SR:SRD,SE:SEK,CH:CHF,SY:SYP,TW:TWD,TJ:TJS,TZ:TZS,TH:THB,TL:USD,TG:XOF,TO:TOP,TT:TTD,TN:TND,TR:TRY,TM:TMT,TV:AUD,UG:UGX,UA:UAH,AE:AED,GB:GBP,US:USD,UY:UYU,UZ:UZS,VU:VUV,VA:EUR,VE:VES,VN:VND,YE:YER,ZM:ZMW,ZW:USD,XK:EUR`;

/** country code → currency code */
export const COUNTRY_CURRENCY: Record<string, string> = Object.fromEntries(PAIRS.split(",").map((p) => p.split(":") as [string, string]));

let regionNames: Intl.DisplayNames | null = null;
let currencyNames: Intl.DisplayNames | null = null;
const rn = (c: string) => { try { regionNames ??= new Intl.DisplayNames(["en"], { type: "region" }); return regionNames.of(c) ?? c; } catch { return c; } };
const cn = (c: string) => { try { currencyNames ??= new Intl.DisplayNames(["en"], { type: "currency" }); return currencyNames.of(c) ?? c; } catch { return c; } };

/** Every country, A to Z. Ghana, Nigeria and Kenya are not moved: the list is searchable by typing. */
export const ALL_COUNTRIES: { code: string; name: string }[] = Object.keys(COUNTRY_CURRENCY)
  .map((code) => ({ code, name: rn(code) }))
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

/** The symbol a person expects to see. Letters get a space after them ("KSh 1,200"); signs do not ("€40"). */
const SIGN: Record<string, string> = {
  GHS: "GH₵", NGN: "₦", USD: "US$", KES: "KSh ", ZAR: "R", UGX: "USh ", TZS: "TSh ", RWF: "RF ", ZMW: "K", ETB: "Br ", EGP: "E£", MAD: "MAD ",
  XOF: "CFA ", XAF: "FCFA ", GBP: "£", EUR: "€", INR: "₹", BRL: "R$", CAD: "CA$", AUD: "A$", AED: "AED ", JPY: "¥", CNY: "CN¥",
};
function signOf(code: string): string {
  if (SIGN[code]) return SIGN[code];
  try {
    const s = new Intl.NumberFormat("en-US", { style: "currency", currency: code, currencyDisplay: "symbol", maximumFractionDigits: 0 }).formatToParts(1).find((p) => p.type === "currency")?.value ?? code;
    return /[A-Za-z]$/.test(s) ? `${s} ` : s;
  } catch { return `${code} `; }
}

export const ALL_CURRENCY_CODES: string[] = [...new Set(Object.values(COUNTRY_CURRENCY))].sort();

export interface CurrencyInfo { symbol: string; label: string; where: string }
/** Every currency: its sign, its name ("Kenyan Shilling") and where it is used. */
export const CURRENCY_TABLE: Record<string, CurrencyInfo> = Object.fromEntries(ALL_CURRENCY_CODES.map((code) => {
  const where = Object.entries(COUNTRY_CURRENCY).filter(([, c]) => c === code).map(([k]) => rn(k));
  return [code, { symbol: signOf(code), label: cn(code), where: where.length > 3 ? `${where.slice(0, 2).join(", ")} and ${where.length - 2} more` : where.join(", ") }];
}));
