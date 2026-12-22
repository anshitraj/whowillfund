export const STARTER = { id: "starter", name: "15 credits", credits: 15, price: "$4.99", cents: 499, listPrice: "$20", discount: 75, productKey: "DODO_15_PRODUCT_ID" } as const;
export const LIFETIME = { id: "lifetime", name: "Lifetime", credits: null, price: "$19", cents: 1900, listPrice: "$199", discount: 90, productKey: "DODO_LIFETIME_PRODUCT_ID" } as const;

// Retired products can still receive delayed payment confirmations and refunds.
const LEGACY = { id:"growth", name:"40 credits", credits:40, price:"$9.99", cents:999, productKey:"DODO_40_PRODUCT_ID" } as const;
export const PACKS = [STARTER, LIFETIME] as const;
export const RECEIPT_PRODUCTS = [...PACKS, LEGACY] as const;
export type CreditPack = (typeof PACKS)[number];
export type ReceiptProduct = (typeof RECEIPT_PRODUCTS)[number];
export function findPack(id: unknown) {
  return PACKS.find((p) => p.id === id);
}
