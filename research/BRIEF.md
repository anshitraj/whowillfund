# Research brief: Who Will Fund Me program index

Who Will Fund Me lists funding programs startups can apply to: **grants, fellowships, accelerators and VC funds**. You are one of several research agents, each covering one slice. Your job: find programs in your slice that are **well known and reputable**, verify each one on its official site, and write them to a JSON file.

Today is **2026-12-20**. Programs must be active now (open, rolling, or with a next round announced).

## Quality bar: no programs "no one has heard of"

Include a program only if at least one of these is true, and say which in `notability`:

- Run by a **government agency** or official public body (national, EU, state/provincial).
- Run by a **major foundation, university or research institution** with a long public track record.
- Run by a **major tech company** or a **top blockchain foundation** (an ecosystem with real usage, roughly top 50 by developer activity or TVL).
- An **accelerator or fellowship** running ≥3 years with **named, recognisable alumni** (cite 2–3), or backed by a top-tier firm.
- A **VC firm** with a recognisable portfolio (cite 2–3 well-known companies) or a fund of $50M+ under management.

Exclude: obscure or brand-new programs with no track record, programs that charge founders to apply or join (except Founder Institute-style programs already listed), "grant" listings that are really loans or tax credits, consultancies, scams, permanently closed or paused programs, anything you can't verify on an official page.

**Quality beats quantity.** 20 solid entries are better than 50 shaky ones. Aim for 20–40.

## Verify every entry

For each program, open its **official page** (not an aggregator) and confirm: it exists, it's still running in late 2026, the amount and terms. Put that page in `sourceUrl`. If amount or terms aren't stated officially, use `"Varies"` — never invent numbers. Only set `deadline` if the official page states a future close date (after 2026-12-20).

## Do not duplicate

These are already in the index; skip them (and their obvious variants):

Y Combinator; a16z speedrun; Techstars; Antler; Entrepreneur First; South Park Commons Founder Fellowship; Neo Accelerator; PearX; 500 Global Accelerator; Plug and Play; Alchemist Accelerator; Google for Startups Accelerator; MassChallenge; Seedcamp; Station F Founders Program; Peak XV Surge; Accel Atoms; a16z crypto CSX; Alliance; Outlier Ventures Base Camp; Founder Institute; TinySeed; IndieBio; HAX; Berkeley SkyDeck; StartX; MIT delta v; Greentown Labs; JLABS; NVIDIA Inception; Start-Up Chile; HF0; 100X.VC; Thiel Fellowship; Z Fellows; Emergent Ventures; 1517 Medici Grants; Neo Scholars; Echoing Green Fellowship; Activate Fellowship; Breakthrough Energy Fellows; Cartier Women's Initiative; Tony Elumelu Foundation Entrepreneurship Programme; MIT Solve; Hult Prize; AI Grant; NSF SBIR / STTR; NIH SBIR / STTR; EIC Accelerator; Innovate UK Funding Competitions; Startup India Seed Fund Scheme; BIRAC BIG; NRC IRAP; Startup SG Founder; Fast Forward; NLnet / NGI Zero; Sovereign Tech Fund; FLOSS/fund; Prototype Fund; Gitcoin Grants; Ethereum Foundation ESP; Optimism Grants & Retro Funding; Arbitrum Foundation Grants; Solana Foundation Grants; Base Builder Grants; Polygon Community Grants; Stellar Community Fund; Filecoin Dev Grants; Aptos Foundation Grants; Sui Foundation Grants; Starknet Seed Grants; Uniswap Foundation Grants; Chainlink Community Grants; Andreessen Horowitz; Sequoia Capital; Accel; Lightspeed Venture Partners; Index Ventures; Greylock; Benchmark; First Round Capital; Founders Fund; General Catalyst; Kleiner Perkins; Khosla Ventures; NEA; Bessemer Venture Partners; Insight Partners; GV; Initialized Capital; SV Angel; Hustle Fund; Precursor Ventures; Afore Capital; BoxGroup; Felicis; Lux Capital; Conviction; Radical Ventures; Bain Capital Ventures; Lerer Hippeau; Abstract Ventures; Soma Capital; Dorm Room Fund; Contrary; Female Founders Fund; a16z crypto; Paradigm; Multicoin Capital; Pantera Capital; Polychain Capital; Dragonfly; Electric Capital; Coinbase Ventures; YZi Labs; Lowercarbon Capital; Breakthrough Energy Ventures; Congruent Ventures; Obvious Ventures; DCVC; Root Ventures; Eclipse; Playground Global; SOSV; ARCH Venture Partners; Flagship Pioneering; Rock Health; Boldstart Ventures; Heavybit; Amplify Partners; YL Ventures; Team8; Ribbit Capital; QED Investors; Forerunner Ventures; Reach Capital; BITKRAFT Ventures; Griffin Gaming Partners; Peak XV Partners; Blume Ventures; Elevation Capital; Nexus Venture Partners; LocalGlobe; Balderton Capital; Atomico; Northzone; Point Nine; Cherry Ventures; Speedinvest; Kaszek; monashees; TLcom Capital; Partech Africa; Future Africa.

Also removed on purpose (don't re-add): Web3 Foundation Grants (ended), Rough Draft Ventures (defunct), Sequoia Arc (page gone).

## Output

Write a JSON array to the file path your task gives you, using the Write tool. Each element:

```json
{
  "name": "Program name as the org calls it",
  "org": "Organisation running it",
  "type": "grant | fellowship | accelerator | venture",
  "summary": "1–2 factual sentences: who it funds and what you get. No hype.",
  "amount": "Human line from the official page, e.g. \"Up to $275K\", \"€50K–€2.5M\", \"$125K for 7%\", \"Varies\"",
  "amountUsd": 275000,
  "equity": "\"None\" for grants/fellowships, else the stated terms or \"Equity\"",
  "sectors": [],
  "stages": ["idea", "pre-seed"],
  "regions": ["global"],
  "audience": [],
  "cadence": "rolling | batch | rounds | always",
  "status": "open | upcoming",
  "deadline": null,
  "website": "https://official-homepage",
  "applyUrl": "https://official-apply-page (or same as website)",
  "x": "handle without @, or omit",
  "email": "public contact email, or omit",
  "requirements": ["3–6 concrete eligibility/application requirements from the official page"],
  "perks": ["2–5 concrete things you get besides money"],
  "eligibilityNote": "One plain-language caveat, e.g. 'US-incorporated, 51% US-owned small businesses only.' Omit if none.",
  "notability": "Why it qualifies: e.g. 'US federal program (DoD)' or 'Alumni: Stripe, Notion, Figma'",
  "sourceUrl": "https://the-official-page-you-verified"
}
```

Allowed values (use only these):

- `sectors`: ai, web3, fintech, climate, health, biotech, devtools, b2b-saas, consumer, deeptech, hardware, robotics, open-source, security, edtech, gaming, marketplace, social-impact, defense. **Empty array = sector-agnostic** (use that for generalist programs).
- `stages`: idea, pre-seed, seed, series-a, growth. List every stage it accepts.
- `regions`: global, us, canada, latam, europe, uk, india, asia, mena, africa, oceania. Use the regions where founders must be based/incorporated; `global` if open worldwide.
- `audience` (only if the program is restricted to or specifically targets them): students, young, women, underrepresented, researchers, nonprofit, open-source, repeat-founders, solo.
- `cadence`: rolling (apply any time), batch (cohorts), rounds (calls with deadlines), always (investor that takes pitches any time).
- `amountUsd`: approximate upper bound in USD as a number, or omit if "Varies".

Make sure the file is valid JSON (no comments, no trailing commas). When done, reply with only: the file path, the number of entries, and a one-line list of anything notable you excluded and why. Do not paste the JSON into your reply.
