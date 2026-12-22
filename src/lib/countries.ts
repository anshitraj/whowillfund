import type { Region } from "./types";

/**
 * Who can apply, as a list of "places": ISO 3166-1 alpha-2 country codes
 * ("IN") and lowercase area keys ("southeast-asia"). Countries under broad
 * sanctions are left out, because region-wide funds rarely cover them.
 */
export const COUNTRIES: Record<string, string> = {
  AE: "United Arab Emirates", AD: "Andorra", AG: "Antigua and Barbuda", AL: "Albania", AM: "Armenia", AO: "Angola",
  AR: "Argentina", AT: "Austria", AU: "Australia", BA: "Bosnia and Herzegovina", BB: "Barbados", BD: "Bangladesh",
  BE: "Belgium", BF: "Burkina Faso", BG: "Bulgaria", BH: "Bahrain", BI: "Burundi", BJ: "Benin", BN: "Brunei",
  BO: "Bolivia", BR: "Brazil", BS: "Bahamas", BT: "Bhutan", BW: "Botswana", BZ: "Belize", CA: "Canada",
  CD: "DR Congo", CF: "Central African Republic", CG: "Congo", CH: "Switzerland", CI: "Côte d’Ivoire", CL: "Chile",
  CM: "Cameroon", CN: "China", CO: "Colombia", CR: "Costa Rica", CV: "Cape Verde", CY: "Cyprus", CZ: "Czechia",
  DE: "Germany", DJ: "Djibouti", DK: "Denmark", DM: "Dominica", DO: "Dominican Republic", DZ: "Algeria",
  EC: "Ecuador", EE: "Estonia", EG: "Egypt", ER: "Eritrea", ES: "Spain", ET: "Ethiopia", EU: "European Union",
  FI: "Finland", FR: "France", GA: "Gabon", GB: "United Kingdom", GD: "Grenada", GE: "Georgia", GH: "Ghana",
  GM: "Gambia", GN: "Guinea", GQ: "Equatorial Guinea", GR: "Greece", GT: "Guatemala", GW: "Guinea-Bissau",
  GY: "Guyana", HK: "Hong Kong", HN: "Honduras", HR: "Croatia", HT: "Haiti", HU: "Hungary", ID: "Indonesia",
  IE: "Ireland", IL: "Israel", IN: "India", IQ: "Iraq", IS: "Iceland", IT: "Italy", JM: "Jamaica", JO: "Jordan",
  JP: "Japan", KE: "Kenya", KG: "Kyrgyzstan", KH: "Cambodia", KM: "Comoros", KN: "Saint Kitts and Nevis",
  KR: "South Korea", KW: "Kuwait", KZ: "Kazakhstan", LA: "Laos", LB: "Lebanon", LC: "Saint Lucia",
  LI: "Liechtenstein", LK: "Sri Lanka", LR: "Liberia", LS: "Lesotho", LT: "Lithuania", LU: "Luxembourg",
  LV: "Latvia", LY: "Libya", MA: "Morocco", MC: "Monaco", MD: "Moldova", ME: "Montenegro", MG: "Madagascar",
  MK: "North Macedonia", ML: "Mali", MM: "Myanmar", MN: "Mongolia", MO: "Macau", MR: "Mauritania", MT: "Malta",
  MU: "Mauritius", MV: "Maldives", MW: "Malawi", MX: "Mexico", MY: "Malaysia", MZ: "Mozambique", NA: "Namibia",
  NE: "Niger", NG: "Nigeria", NI: "Nicaragua", NL: "Netherlands", NO: "Norway", NP: "Nepal", NZ: "New Zealand",
  OM: "Oman", PA: "Panama", PE: "Peru", PH: "Philippines", PK: "Pakistan", PL: "Poland", PS: "Palestine",
  PT: "Portugal", PY: "Paraguay", QA: "Qatar", RO: "Romania", RS: "Serbia", RW: "Rwanda", SA: "Saudi Arabia",
  SC: "Seychelles", SD: "Sudan", SE: "Sweden", SG: "Singapore", SI: "Slovenia", SK: "Slovakia", SL: "Sierra Leone",
  SM: "San Marino", SN: "Senegal", SO: "Somalia", SR: "Suriname", SS: "South Sudan", ST: "São Tomé and Príncipe",
  SV: "El Salvador", SZ: "Eswatini", TD: "Chad", TG: "Togo", TH: "Thailand", TJ: "Tajikistan", TL: "Timor-Leste",
  TM: "Turkmenistan", TN: "Tunisia", TR: "Türkiye", TT: "Trinidad and Tobago", TW: "Taiwan", TZ: "Tanzania",
  UA: "Ukraine", UG: "Uganda", US: "United States", UY: "Uruguay", UZ: "Uzbekistan",
  VC: "Saint Vincent and the Grenadines", VE: "Venezuela", VN: "Vietnam", XK: "Kosovo", ZA: "South Africa",
  ZM: "Zambia", ZW: "Zimbabwe",
};

const list = (s: string) => s.split(" ");

// "EU" is a member of an area when the whole Union is covered.
const EU = list("EU AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE");
const NORTH_AFRICA = list("DZ EG LY MA TN");
const SUB_SAHARAN = list(
  "AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ GQ ER SZ ET GA GM GH GN GW KE LS LR MG MW ML MR MU MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG UG ZM ZW",
);
const LATAM = list("AR BO BR CL CO CR DO EC SV GT HN MX NI PA PY PE UY VE");

export const AREAS: Record<string, { name: string; members: string[] }> = {
  // Site regions. India and the UK are separate regions, so they are not repeated here.
  europe: { name: "Europe", members: [...EU, ...list("AL AD AM BA CH GE IS XK LI MC MD ME MK NO RS SM TR UA")] },
  asia: {
    name: "Asia",
    members: list("BD BT BN KH CN HK ID JP KZ KG LA MO MY MV MN MM NP PK PH SG KR LK TW TJ TH TL TM UZ VN"),
  },
  // Most region-wide listings here are Arab-market funds. Programs for Israel are tagged IL.
  mena: { name: "Middle East & North Africa", members: list("AE BH DZ EG IQ JO KW LB LY MA OM PS QA SA TN") },
  africa: { name: "Africa", members: [...NORTH_AFRICA, ...SUB_SAHARAN] },
  latam: { name: "Latin America", members: LATAM },
  oceania: { name: "Oceania", members: ["AU", "NZ"] },
  // Narrower groups named by individual programs.
  eu: { name: "European Union", members: EU },
  // Countries associated to the whole of Horizon Europe, so not the Pillar II-only ones
  // (Canada, South Korea, Japan, New Zealand, Australia). Checked December 2026.
  horizon: {
    name: "EU & associated countries",
    members: [...EU, ...list("AL AM BA CH EG GB GE IL IS MD ME MK NO RS TN TR UA XK")],
  },
  nato: {
    name: "NATO countries",
    members: list("AL BE BG CA HR CZ DK EE FI FR DE GR HU IS IT LV LT LU ME NL MK NO PL PT RO SK SI ES SE TR GB US"),
  },
  nordics: { name: "Nordics & Baltics", members: list("DK EE FI IS LV LT NO SE") },
  "eastern-europe": {
    name: "Eastern Europe",
    members: list("AL BA BG HR CZ EE GE HU XK LV LT MD ME MK PL RO RS SK SI UA"),
  },
  "southeast-asia": { name: "Southeast Asia", members: list("BN KH ID LA MY MM PH SG TH TL VN") },
  "sub-saharan-africa": { name: "Sub-Saharan Africa", members: SUB_SAHARAN },
  lac: {
    name: "Latin America & Caribbean",
    members: [...LATAM, ...list("AG BS BB BZ DM GD GY HT JM KN LC SR TT VC")],
  },
};

const REGION_PLACE: Partial<Record<Region, string>> = { us: "US", canada: "CA", uk: "GB", india: "IN" };

type Located = { regions: Region[]; places?: string[] };

/** Named countries when we have them, otherwise the listing's broad regions. */
export function placesOf(p: Located): string[] {
  if (p.places?.length) return p.places;
  if (p.regions.includes("global")) return ["global"];
  return p.regions.map((r) => REGION_PLACE[r] ?? r);
}

export const placeName = (place: string) =>
  place === "global" ? "Global" : (COUNTRIES[place] ?? AREAS[place]?.name ?? place);

/** "the United States", "India": the name as it reads after "in". */
export const inSentence = (code: string) =>
  /^(United|European|Netherlands|Philippines|Bahamas|Gambia|Maldives|Comoros|Seychelles|Dominican Republic|Central African|Solomon|Marshall|DR )/.test(COUNTRIES[code])
    ? `the ${COUNTRIES[code]}` : COUNTRIES[code];

/** Flag file for a place, or null for areas that have no flag. */
export const placeFlag = (place: string) => (place === "eu" ? "EU" : COUNTRIES[place] ? place : null);

/** "Austria", "Austria, Croatia" or "Austria, Croatia + 4 more". */
export function placeSummary(places: string[]) {
  const names = places.map(placeName);
  return names.length <= 2 ? names.join(", ") : `${names.slice(0, 2).join(", ")} + ${names.length - 2} more`;
}

/** How directly a program covers a country: 0 names it, 1 covers its area, 2 is worldwide, null does not. */
export function reach(p: Located, code: string): 0 | 1 | 2 | null {
  const places = placesOf(p);
  if (places.includes(code) || (code === "EU" && places.includes("eu"))) return 0;
  if (places.some((x) => AREAS[x]?.members.includes(code))) return 1;
  return places.includes("global") ? 2 : null;
}

/** Programs for one country, excluding worldwide ones. Those naming the country come first. */
export function programsIn<T extends Located>(programs: T[], code: string): T[] {
  return programs
    .filter((p) => (reach(p, code) ?? 2) < 2)
    .sort((a, b) => reach(a, code)! - reach(b, code)!);
}

export const countrySlug = (code: string) =>
  COUNTRIES[code]
    .normalize("NFD")
    .replace(/[\u0300-\u036f’]/g, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, "-");

const BY_SLUG = new Map(Object.keys(COUNTRIES).map((code) => [countrySlug(code), code]));
export const countryFromSlug = (slug: string) => BY_SLUG.get(slug);

export const COUNTRY_OPTIONS = Object.entries(COUNTRIES).sort((a, b) => a[1].localeCompare(b[1], "en"));

/** Keeps valid country codes from extracted data; "EU" becomes the area. */
export function cleanPlaces(codes: string[] | null | undefined): string[] | undefined {
  const places = (codes ?? []).map((c) => c.trim().toUpperCase()).filter((c) => COUNTRIES[c]);
  return places.length ? [...new Set(places.map((c) => (c === "EU" ? "eu" : c)))] : undefined;
}
