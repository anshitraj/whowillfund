/**
 * Countries and areas each program is open to, where the listing's own text is
 * more specific than its broad region. Keys are program slugs; values are ISO
 * country codes or area keys from src/lib/countries.ts. Programs missing here
 * fall back to their region.
 */
const BY_PLACES: Record<string, string> = {
  AU: "arena-launchpad-startup-funding csiro-kick-start innovation-booster-grant launchpad-program-ecosystem-funding mvp-ventures-program map-accelerator-melbourne-accelerator-program main-sequence",
  "AU NZ": "frontier startmate-accelerator airtree-ventures blackbird-ventures",
  "AU NZ southeast-asia IL": "square-peg",
  BR: "fapesp-pipe-pesquisa-inovativa-em-pequenas-empresas astella",
  CH: "start-up-innovation-projects",
  CL: "semilla-inicia",
  DE: "prototype-fund exist-forschungstransfer exist-grundungsstipendium german-accelerator",
  DK: "innobooster innofounder",
  EG: "start-it-incubation-program",
  "EG GH NG TZ UG": "mastercard-foundation-edtech-fellowship",
  ES: "neotec",
  "ES DE GB BR": "wayra",
  FI: "sprint-grant lifeline-ventures",
  FR: "aide-au-developpement-deeptech bourse-french-tech i-lab-innovation-competition-concours-dinnovation-i-lab french-tech-tremplin-incubation",
  "FR DE PT ES GB": "sage-impact-entrepreneurship-program",
  "GH KE NG SN": "mest-ai-startup-programme",
  HK: "cyberport-creative-micro-fund-ccmf cyberport-incubation-programme hkstp-ideation-programme hkstp-incubation-programme",
  IE: "new-frontiers pre-seed-start-fund-pssf",
  IL: "yl-ventures fast-track-funding-program-rd-fund ideation-tnufa-incentive-program iia-technology-incubators startup-fund-pre-seed-seed-and-round-a-programs tnufa-challenge-breakthrough-technologies-bio-computing manufacturing-industry-accelerators vertex-ventures-israel",
  "IL US": "team8",
  "IL JP": "israeljapan-joint-rd",
  "IN southeast-asia": "peak-xv-surge peak-xv-partners jungle-ventures vertex-ventures-southeast-asia-india",
  "IN africa eastern-europe southeast-asia": "superteam-instagrants",
  "IN africa latam mena southeast-asia": "btrust-developer-grants",
  JP: "deep-tech-startups-support-program-dtsu-gx green-innovation-fund japan-small-business-sustainability-subsidy-general-type nedo-entrepreneurs-program-nep-yakushin-course open-network-lab-seed-accelerator coral-capital",
  "JP US CA asia": "global-brain",
  "JP southeast-asia": "east-ventures",
  KR: "tips antler-korea-inception-track antler-korea-residency sparklabs-accelerator kakao-ventures",
  MY: "cradle-fund-incubator",
  "KE NG": "cchub-edtech-fellowship-programme",
  NO: "innovation-norway-startup-grant-1 startup-grants-1-2-oppstartstilskudd",
  NZ: "deep-tech-incubator-programme new-to-rd-grant icehouse-ventures",
  SA: "mvplab flat6labs-riyadh-seed-program",
  AE: "mbrif-guarantee-scheme",
  SE: "innovative-startups vinnova-innovation-funding sting-core almi-invest",
  SG: "startup-sg-founder startup-sg-tech",
  TR: "1812investment-based-entrepreneurship-support-program",
  TW: "sbir-taiwan-small-business-innovation-research taiwan-sbir",
  "TW southeast-asia": "appworks-accelerator",
  UY: "apoyo-a-emprendimientos-innovadores",
  "XK MK": "western-balkan-accelerator-program",
  US: "bravo-venture-fellowship",
  "US eu GB SG": "founderorg-fellowship",
  "US europe IL": "masschallenge",
  eu: "eic-step-scale-up",
  horizon:
    "eic-accelerator eic-accelerator-open eic-pathfinder eic-transition eit-urban-mobility-financial-support-to-startups european-research-council women-techeu",
  nato: "diana-challenge-programme",
  nordics: "byfounders inventure",
  lac: "lac-climate-fellowship ylai-fellowship-program",
  "sub-saharan-africa": "africa-prize-for-engineering-innovation savannah-fund",
  "southeast-asia": "iterative-accelerator openspace wavemaker-partners-southeast-asia",
  "southeast-asia mena": "golden-gate-ventures",
};

export const PROGRAM_PLACES = new Map(
  Object.entries(BY_PLACES).flatMap(([places, slugs]) =>
    slugs.split(" ").map((slug): [string, string[]] => [slug, places.split(" ")]),
  ),
);

export function withPlaces<T extends { slug: string; places?: string[] }>(p: T): T {
  const places = PROGRAM_PLACES.get(p.slug);
  return places ? { ...p, places } : p;
}
