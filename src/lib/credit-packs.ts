export const FREE_MONTHLY = 5;

/** `monthly` is how many new applications the plan includes in any 30 days. */
export const MONTHLY = { id: "monthly", name: "Monthly", recurring: true, monthly: 30, credits: null, price: "$4.99", cents: 499, listPrice: "$20", discount: 75, productKey: "DODO_MONTHLY_PRODUCT_ID" } as const;
export const LIFETIME = { id: "lifetime", name: "Lifetime", recurring: false, monthly: 100, credits: null, price: "$19", cents: 1900, listPrice: "$199", discount: 90, productKey: "DODO_LIFETIME_PRODUCT_ID" } as const;

// Retired products can still receive delayed payment confirmations and refunds.
const LEGACY = [
  { id: "starter", name: "15 credits", recurring: false, credits: 15, price: "$4.99", cents: 499, productKey: "DODO_15_PRODUCT_ID" },
  { id: "growth", name: "40 credits", recurring: false, credits: 40, price: "$9.99", cents: 999, productKey: "DODO_40_PRODUCT_ID" },
] as const;
export const PACKS = [MONTHLY, LIFETIME] as const;
/** One-time purchases. Monthly payments are tracked as a subscription instead. */
export const RECEIPT_PRODUCTS = [LIFETIME, ...LEGACY] as const;
export type Plan = (typeof PACKS)[number];
export type ReceiptProduct = (typeof RECEIPT_PRODUCTS)[number];
export function findPack(id: unknown) {
  return PACKS.find((p) => p.id === id);
}
