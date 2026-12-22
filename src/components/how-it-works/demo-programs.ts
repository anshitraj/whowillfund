/** Three real matches for a fintech startup in India, in the order the matcher ranks them at each stage. */
export const RANKING = {
  "Pre-seed": ["t-hub-hyderabad", "500-global", "south-park-commons-founder-fellowship"],
  Seed: ["500-global", "t-hub-hyderabad", "qed-investors"],
};

/** The last one is the program picked in step 3. */
export const COMPARED = ["500-global", "t-hub-hyderabad", "y-combinator"];

export const DEMO_PROGRAMS = [...new Set([...Object.values(RANKING).flat(), ...COMPARED])];
