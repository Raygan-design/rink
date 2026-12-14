/**
 * Mobile money services and banks for the "Ways to pay you" picker on an invoice (Figma F5a-c).
 * The list starts with the owner's country; searching also finds the other countries here.
 * Anything not listed can still be typed by hand.
 */
/** branch: banks in this country usually ask which branch the money goes to, so the Branch field is shown up front */
export interface PayCountry { code: string; name: string; branch: boolean; mobile: string[]; banks: string[] }

export const PAY_COUNTRIES: PayCountry[] = [
  { code: "GH", name: "Ghana", branch: false,
    mobile: ["MTN Mobile Money","Telecel Cash","AirtelTigo Money"],
    banks: ["GCB Bank","Absa Bank Ghana","Ecobank Ghana","Stanbic Bank Ghana","Standard Chartered Ghana","Fidelity Bank Ghana","CalBank","Zenith Bank Ghana","Access Bank Ghana","Republic Bank Ghana","First National Bank Ghana","Prudential Bank","Consolidated Bank Ghana","Societe Generale Ghana","UBA Ghana","GTBank Ghana","Agricultural Development Bank","National Investment Bank","First Atlantic Bank","OmniBSIC Bank","Bank of Africa Ghana","Universal Merchant Bank","ARB Apex Bank","FBNBank Ghana","GN Bank"] },
  { code: "NG", name: "Nigeria", branch: false,
    mobile: ["OPay","PalmPay","Moniepoint","Kuda","Paga","Carbon","FairMoney"],
    banks: ["Access Bank","GTBank","First Bank of Nigeria","Zenith Bank","UBA","Stanbic IBTC","Fidelity Bank Nigeria","Sterling Bank","Union Bank","Wema Bank","Polaris Bank","FCMB","Ecobank Nigeria","Keystone Bank","Providus Bank","Standard Chartered Nigeria","Citibank Nigeria","Heritage Bank","Jaiz Bank","Unity Bank","Globus Bank","Parallex Bank","Optimus Bank","SunTrust Bank Nigeria","OPay","PalmPay","Moniepoint","Kuda","Titan Trust Bank","Premium Trust Bank","Lotus Bank","TAJ Bank","Nova Bank"] },
  { code: "KE", name: "Kenya", branch: true,
    mobile: ["M-Pesa","Airtel Money","T-Kash"],
    banks: ["KCB Bank","Equity Bank","Co-operative Bank of Kenya","Absa Bank Kenya","Standard Chartered Kenya","Stanbic Bank Kenya","NCBA Bank","I&M Bank","Diamond Trust Bank","Family Bank","Sidian Bank","Bank of Africa Kenya","HF Group","Ecobank Kenya","Gulf African Bank","Credit Bank","Consolidated Bank of Kenya","Guaranty Trust Bank Kenya","Prime Bank Kenya","Victoria Commercial Bank","Middle East Bank Kenya","ABC Bank Kenya","SBM Bank Kenya","Citibank Kenya","Bank of Baroda Kenya","Kingdom Bank","Access Bank Kenya","Development Bank of Kenya","Mwalimu National Bank"] },
  { code: "ZA", name: "South Africa", branch: false,
    mobile: [],
    banks: ["Standard Bank","FNB","Absa Bank South Africa","Nedbank","Capitec","Investec","TymeBank","Discovery Bank","African Bank","Bank Zero","Sasfin","Mercantile Bank","Bidvest Bank","Grindrod Bank","HBZ Bank","Albaraka Bank","Ubank","South African Postbank","RMB","Access Bank South Africa"] },
  { code: "UG", name: "Uganda", branch: true,
    mobile: ["MTN Mobile Money","Airtel Money"],
    banks: ["Stanbic Bank Uganda","Centenary Bank","DFCU Bank","Absa Bank Uganda","Equity Bank Uganda","Standard Chartered Uganda","Bank of Africa Uganda","KCB Bank Uganda","Housing Finance Bank Uganda","Orient Bank","Finance Trust Bank","Tropical Bank","Opportunity Bank Uganda","Diamond Trust Bank Uganda","Citibank Uganda","Ecobank Uganda","Exim Bank Uganda","Bank of Baroda Uganda","PostBank Uganda"] },
  { code: "TZ", name: "Tanzania", branch: true,
    mobile: ["M-Pesa","Mixx by Yas","Airtel Money","HaloPesa"],
    banks: ["CRDB Bank","NMB Bank","NBC Bank","Stanbic Bank Tanzania","Absa Bank Tanzania","Equity Bank Tanzania","Exim Bank Tanzania","DTB Tanzania","Azania Bank","Akiba Commercial Bank","Amana Bank","Bank of Africa Tanzania","Citibank Tanzania","DCB Commercial Bank","I&M Bank Tanzania","KCB Bank Tanzania","Mkombozi Commercial Bank","Mwalimu Commercial Bank","People's Bank of Zanzibar","Tanzania Postal Bank","TIB Development Bank","Ecobank Tanzania","Standard Chartered Tanzania","ABC Tanzania","Maendeleo Bank"] },
  { code: "RW", name: "Rwanda", branch: false,
    mobile: ["MTN Mobile Money","Airtel Money"],
    banks: ["Bank of Kigali","I&M Bank Rwanda","Equity Bank Rwanda","KCB Bank Rwanda","Access Bank Rwanda","Ecobank Rwanda","BPR Bank Rwanda","Cogebanque","GT Bank Rwanda","Urwego Bank","Zigama CSS","Unguka Bank","Bank of Africa Rwanda","Development Bank of Rwanda"] },
  { code: "CI", name: "Côte d'Ivoire", branch: false,
    mobile: ["Orange Money","MTN Mobile Money","Moov Money","Wave"],
    banks: ["Ecobank Côte d'Ivoire","Société Générale Côte d'Ivoire","NSIA Banque","Bank of Africa Côte d'Ivoire","SIB","Coris Bank","Banque Atlantique","BICICI","BNI Côte d'Ivoire","Orabank Côte d'Ivoire","Versus Bank","Bridge Bank Group","BHCI","UBA Côte d'Ivoire","Standard Chartered Côte d'Ivoire","BGFIBank Côte d'Ivoire","Citibank Côte d'Ivoire"] },
  { code: "SN", name: "Senegal", branch: false,
    mobile: ["Orange Money","Wave","Free Money"],
    banks: ["CBAO","Ecobank Sénégal","Société Générale Sénégal","BICIS","Banque Atlantique Sénégal","Banque Islamique du Sénégal","La Banque Agricole","Bank of Africa Sénégal","UBA Sénégal","Orabank Sénégal","BNDE","Banque de l'Habitat du Sénégal"] },
  { code: "CM", name: "Cameroon", branch: false,
    mobile: ["MTN Mobile Money","Orange Money"],
    banks: ["Afriland First Bank","Ecobank Cameroon","UBA Cameroon","SCB Cameroun","BICEC","Société Générale Cameroun","BGFIBank Cameroun","Banque Atlantique Cameroun","Crédit Communautaire d'Afrique","Commercial Bank Cameroun","Citibank Cameroon"] },
  { code: "ZM", name: "Zambia", branch: true,
    mobile: ["MTN Mobile Money","Airtel Money","Zamtel Kwacha"],
    banks: ["Zanaco","Stanbic Bank Zambia","Absa Bank Zambia","FNB Zambia","Indo-Zambia Bank","Standard Chartered Zambia","Ecobank Zambia","First Capital Bank Zambia","Bank of China Zambia","Access Bank Zambia","UBA Zambia","Citibank Zambia","Investrust Bank","Bank ABC Zambia","Cavmont Bank"] },
  { code: "ZW", name: "Zimbabwe", branch: true,
    mobile: ["EcoCash","OneMoney","InnBucks","Telecash"],
    banks: ["CBZ Bank","Stanbic Bank Zimbabwe","FBC Bank","NMB Bank Zimbabwe","Steward Bank","Ecobank Zimbabwe","ZB Bank","CABS","Agribank","Nedbank Zimbabwe","First Capital Bank Zimbabwe","Standard Chartered Zimbabwe","Metbank"] },
  { code: "ET", name: "Ethiopia", branch: true,
    mobile: ["telebirr","CBE Birr","M-Birr","Amole"],
    banks: ["Commercial Bank of Ethiopia","Awash Bank","Dashen Bank","Bank of Abyssinia","Wegagen Bank","Cooperative Bank of Oromia","Nib International Bank","United Bank Ethiopia","Zemen Bank","Hibret Bank","Oromia Bank","Berhan Bank","Bunna Bank","Abay Bank","Lion International Bank"] },
  { code: "EG", name: "Egypt", branch: true,
    mobile: ["Vodafone Cash","Orange Cash","Etisalat Cash","Fawry","InstaPay"],
    banks: ["CIB","Banque Misr","National Bank of Egypt","QNB Egypt","Bank of Alexandria","HSBC Egypt","Arab African International Bank","Faisal Islamic Bank of Egypt","Banque du Caire","Housing and Development Bank","Crédit Agricole Egypt","Emirates NBD Egypt","ADIB Egypt","Egyptian Gulf Bank","Suez Canal Bank","Egypt Post"] },
  { code: "MA", name: "Morocco", branch: false,
    mobile: [],
    banks: ["Attijariwafa Bank","Banque Populaire","BMCE Bank of Africa","CIH Bank","Bank of Africa","Crédit Agricole du Maroc","Crédit du Maroc","Société Générale Maroc","BMCI","CFG Bank","Al Barid Bank"] },
  { code: "GB", name: "United Kingdom", branch: false,
    mobile: [],
    banks: ["Barclays","HSBC UK","Lloyds Bank","NatWest","Monzo","Starling Bank","Santander UK","Nationwide","Halifax","TSB","Revolut","Wise","Metro Bank"] },
  { code: "US", name: "United States", branch: false,
    mobile: [],
    banks: ["Chase","Bank of America","Wells Fargo","Citibank","Capital One","U.S. Bank","TD Bank","PNC Bank","Truist","Citizens","Ally Bank","Discover Bank","Navy Federal Credit Union","Charles Schwab Bank","Chime","SoFi"] },
  { code: "BJ", name: "Benin", branch: false,
    mobile: ["MTN Mobile Money","Moov Money","Celtiis Cash"],
    banks: ["Ecobank Bénin","Bank of Africa Bénin","Orabank Bénin","Société Générale Bénin","UBA Bénin","Banque Atlantique Bénin"] },
  { code: "BF", name: "Burkina Faso", branch: false,
    mobile: ["Orange Money","Moov Money","Coris Money"],
    banks: ["Coris Bank International","Ecobank Burkina Faso","Bank of Africa Burkina Faso","Orabank Burkina Faso","Société Générale Burkina Faso","Banque Atlantique Burkina Faso","UBA Burkina Faso"] },
  { code: "ML", name: "Mali", branch: false,
    mobile: ["Orange Money","Moov Money","Sama Money"],
    banks: ["Banque de Développement du Mali","Bank of Africa Mali","Ecobank Mali","Banque Internationale pour le Mali","Orabank Mali","BNDA"] },
  { code: "TG", name: "Togo", branch: false,
    mobile: ["Moov Money","T-Money"],
    banks: ["Ecobank Togo","Orabank Togo","Union Togolaise de Banque","Banque Atlantique Togo","Bank of Africa Togo","BTCI"] },
  { code: "NE", name: "Niger", branch: false,
    mobile: ["Airtel Money","Orange Money","Moov Money","Mynita"],
    banks: ["Bank of Africa Niger","Ecobank Niger","Orabank Niger","Banque Atlantique Niger","Sonibank"] },
  { code: "GN", name: "Guinea", branch: false,
    mobile: ["Orange Money","MTN Mobile Money"],
    banks: ["Ecobank Guinée","Société Générale Guinée","Banque Islamique de Guinée","Vista Bank Guinée","UBA Guinée","BICIGUI"] },
  { code: "LR", name: "Liberia", branch: false,
    mobile: ["Orange Money","MTN Mobile Money"],
    banks: ["Ecobank Liberia","UBA Liberia","Access Bank Liberia","GN Bank Liberia","Afriland First Bank Liberia","Liberian Bank for Development and Investment"] },
  { code: "SL", name: "Sierra Leone", branch: false,
    mobile: ["Orange Money","Afrimoney"],
    banks: ["Rokel Commercial Bank","Sierra Leone Commercial Bank","Ecobank Sierra Leone","Guaranty Trust Bank Sierra Leone","Zenith Bank Sierra Leone","Access Bank Sierra Leone","Standard Chartered Sierra Leone","Union Trust Bank"] },
  { code: "GM", name: "The Gambia", branch: false,
    mobile: ["Wave","Afrimoney","QMoney"],
    banks: ["Trust Bank Gambia","Guaranty Trust Bank Gambia","Ecobank Gambia","Access Bank Gambia","Zenith Bank Gambia","Standard Chartered Gambia","Arab Gambian Islamic Bank","First International Bank Gambia"] },
  { code: "CD", name: "DR Congo", branch: false,
    mobile: ["M-Pesa","Orange Money","Airtel Money","Afrimoney"],
    banks: ["Rawbank","Equity BCDC","Trust Merchant Bank","Access Bank DRC","Standard Bank DRC","BGFIBank DRC","Banque Commerciale du Congo"] },
  { code: "GA", name: "Gabon", branch: false,
    mobile: ["Airtel Money","Moov Money"],
    banks: ["BGFIBank Gabon","UBA Gabon","Ecobank Gabon","Orabank Gabon","BICIG","Union Gabonaise de Banque","Citibank Gabon"] },
  { code: "CG", name: "Congo", branch: false,
    mobile: ["MTN Mobile Money","Airtel Money"],
    banks: ["LCB Bank","BGFIBank Congo","Ecobank Congo","Crédit du Congo","Banque Postale du Congo"] },
  { code: "AO", name: "Angola", branch: false,
    mobile: ["Unitel Money"],
    banks: ["Banco BAI","Banco de Fomento Angola","Banco BIC","Banco Millennium Atlântico","Standard Bank Angola","Banco Sol","Banco Keve"] },
  { code: "MZ", name: "Mozambique", branch: true,
    mobile: ["M-Pesa","e-Mola","mKesh"],
    banks: ["Millennium BIM","Standard Bank Moçambique","BCI","Absa Bank Moçambique","Banco Único","FNB Moçambique","Moza Banco","Nedbank Moçambique"] },
  { code: "MW", name: "Malawi", branch: true,
    mobile: ["Airtel Money","TNM Mpamba"],
    banks: ["National Bank of Malawi","Standard Bank Malawi","FDH Bank","NBS Bank","First Capital Bank Malawi","Ecobank Malawi","CDH Investment Bank"] },
  { code: "BW", name: "Botswana", branch: true,
    mobile: ["Orange Money","MyZaka","Smega"],
    banks: ["First National Bank Botswana","Standard Chartered Botswana","Absa Bank Botswana","Stanbic Bank Botswana","Bank Gaborone","Bank of Baroda Botswana","Access Bank Botswana"] },
  { code: "NA", name: "Namibia", branch: true,
    mobile: [],
    banks: ["Bank Windhoek","FNB Namibia","Standard Bank Namibia","Nedbank Namibia","Letshego Bank Namibia","Bank BIC Namibia","Trustco Bank"] },
  { code: "SZ", name: "Eswatini", branch: false,
    mobile: ["MTN Mobile Money"],
    banks: ["Standard Bank Eswatini","Nedbank Eswatini","FNB Eswatini","Swazi Bank","Eswatini Building Society"] },
  { code: "MU", name: "Mauritius", branch: false,
    mobile: ["Juice","my.t money"],
    banks: ["MCB","SBM Bank Mauritius","Absa Bank Mauritius","Bank One","HSBC Mauritius","Mauritius Post and Cooperative Bank","Standard Bank Mauritius","AfrAsia Bank","Bank of Baroda Mauritius"] },
  { code: "MG", name: "Madagascar", branch: false,
    mobile: ["MVola","Orange Money","Airtel Money"],
    banks: ["BNI Madagascar","Bank of Africa Madagascar","BMOI","BFV-Société Générale","Accès Banque Madagascar"] },
  { code: "SD", name: "Sudan", branch: true,
    mobile: [],
    banks: ["Bank of Khartoum","Faisal Islamic Bank Sudan","Omdurman National Bank"] },
  { code: "DZ", name: "Algeria", branch: false,
    mobile: ["Baridimob"],
    banks: ["Banque Extérieure d'Algérie","Banque Nationale d'Algérie","Crédit Populaire d'Algérie","BADR","Banque de Développement Local","CNEP-Banque","Société Générale Algérie","BNP Paribas El Djazaïr","Gulf Bank Algeria","Algérie Poste"] },
  { code: "TN", name: "Tunisia", branch: false,
    mobile: [],
    banks: ["Banque de Tunisie","BIAT","Attijari Bank Tunisie","Amen Bank","STB","BNA","UIB","ATB","Zitouna Bank","La Poste Tunisienne"] },
  { code: "LY", name: "Libya", branch: false,
    mobile: [],
    banks: ["Wahda Bank","Jumhouria Bank","National Commercial Bank Libya","Bank of Commerce and Development Libya"] },
  { code: "SO", name: "Somalia", branch: false,
    mobile: ["EVC Plus","Zaad","eDahab"],
    banks: ["Salaam Somali Bank","Premier Bank Somalia","IBS Bank","Dahabshil Bank International"] },
  { code: "BI", name: "Burundi", branch: false,
    mobile: ["Lumicash"],
    banks: ["Interbank Burundi","Bancobu","Banque de Crédit de Bujumbura","Ecobank Burundi","CRDB Bank Burundi","Diamond Trust Bank Burundi","Finbank"] },
  { code: "CA", name: "Canada", branch: false,
    mobile: [],
    banks: ["RBC Royal Bank","TD Canada Trust","Scotiabank","BMO","CIBC"] },
  { code: "AE", name: "United Arab Emirates", branch: false,
    mobile: [],
    banks: ["Emirates NBD","First Abu Dhabi Bank","Abu Dhabi Commercial Bank","Dubai Islamic Bank","Mashreq","RAKBANK"] },
  { code: "DE", name: "Germany", branch: false,
    mobile: [],
    banks: ["Deutsche Bank","Commerzbank","N26","Sparkasse","ING Germany"] },
  { code: "FR", name: "France", branch: false,
    mobile: [],
    banks: ["BNP Paribas","Société Générale","Crédit Agricole","LCL","La Banque Postale"] },
];;

/** Which country a money currency most likely means (the owner's country, as far as the invoice knows). */
const CURRENCY_COUNTRY: Record<string, string> = {
  GHS: "GH", NGN: "NG", KES: "KE", ZAR: "ZA", UGX: "UG", TZS: "TZ", RWF: "RW", XOF: "CI", XAF: "CM",
  ZMW: "ZM", USD: "US", GBP: "GB", ETB: "ET", EGP: "EG", MAD: "MA",
  MWK: "MW", BWP: "BW", NAD: "NA", MZN: "MZ", SZL: "SZ", MUR: "MU", AOA: "AO", CDF: "CD", GMD: "GM", SLE: "SL", LRD: "LR",
  GNF: "GN", DZD: "DZ", TND: "TN", SDG: "SD", BIF: "BI", CAD: "CA", AED: "AE", EUR: "DE",
};
export const countryFor = (currency: string): PayCountry =>
  PAY_COUNTRIES.find((c) => c.code === CURRENCY_COUNTRY[currency]) ?? PAY_COUNTRIES[0];

/** Does this bank's country usually want a branch? A bank that isn't listed follows the owner's own country. */
export function branchWanted(bank: string, home: PayCountry): boolean {
  const q = norm(bank);
  const c = PAY_COUNTRIES.find((x) => x.banks.some((b) => norm(b) === q));
  return (c ?? home).branch;
}

export interface PayOption { name: string; country: string; here: boolean }

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/**
 * What to show in the list. The owner's country comes first, then every other country (A to Z), so the list can just keep scrolling.
 * Typed text narrows it to the matching banks or services, in that same order. Each option says which country it belongs to,
 * so the list can put a heading above each country.
 */
export function suggest(kind: "mobile_money" | "bank", home: PayCountry, query: string, limit = 60): PayOption[] {
  const q = norm(query);
  const pick = (c: PayCountry) => (kind === "bank" ? c.banks : c.mobile).map((name) => ({ name, country: c.name, here: c.code === home.code }));
  const others = PAY_COUNTRIES.filter((c) => c.code !== home.code).sort((x, y) => x.name.localeCompare(y.name));
  // mobile money: only the owner's country until they search (other countries still turn up when they type);
  // if their country has none, show them all
  const all = (kind === "mobile_money" && !q && home.mobile.length ? [home] : [home, ...others]).flatMap(pick);
  const hit = (o: PayOption) => norm(`${o.name} ${o.country}`).includes(q);
  const seen = new Set<string>();
  return (q ? all.filter(hit) : all).filter((o) => { const k = o.name + "|" + o.country; return seen.has(k) ? false : (seen.add(k), true); }).slice(0, limit);
}
