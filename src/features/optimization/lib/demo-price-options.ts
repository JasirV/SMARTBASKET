import {
  DEMO_STORES,
  DEMO_PRODUCTS,
  type DemoProduct,
} from "../../search/data/demo-catalog";
import type { PriceOption } from "../types";

function storeById(slug: string) {
  return DEMO_STORES.find((store) => store.slug === slug) ?? null;
}

function branchById(storeSlug: string, branchId: string | null) {
  const store = storeById(storeSlug);
  if (!store || !branchId) return null;
  return store.branches.find((branch) => branch.id === branchId) ?? null;
}

export function buildDemoPriceOptions(productIds?: string[]): Record<string, PriceOption[]> {
  const selected = productIds
    ? new Set(productIds)
    : null;
  const result: Record<string, PriceOption[]> = {};

  for (const product of DEMO_PRODUCTS) {
    if (selected && !selected.has(product.id)) continue;

    const options: PriceOption[] = [];

    for (const price of product.prices) {
      const store = storeById(price.supermarketSlug);
      if (!store) continue;
      const branch = branchById(price.supermarketSlug, price.branchId);
      options.push({
        productId: product.id,
        supermarketId: price.supermarketSlug,
        supermarketName: store.nameEn,
        branchId: price.branchId,
        branchName: branch?.nameEn ?? null,
        branchEmirate: branch?.emirate ?? null,
        price: price.price,
        unitPrice: null,
        unitPriceBasis: null,
        isOffer: false,
        validFrom: null,
        validTo: null,
        available: true,
        priceVerifiedAt: price.verifiedAt,
        lastUpdated: price.updatedAt,
      });
    }

    for (const offer of product.offers) {
      const store = storeById(offer.supermarketSlug);
      if (!store) continue;
      const branch = branchById(offer.supermarketSlug, offer.branchId);
      options.push({
        productId: product.id,
        supermarketId: offer.supermarketSlug,
        supermarketName: store.nameEn,
        branchId: offer.branchId,
        branchName: branch?.nameEn ?? null,
        branchEmirate: branch?.emirate ?? null,
        price: offer.offerPrice,
        unitPrice: null,
        unitPriceBasis: null,
        isOffer: true,
        validFrom: null,
        validTo: null,
        available: true,
        priceVerifiedAt: offer.verifiedAt,
        lastUpdated: offer.updatedAt,
      });
    }

    result[product.id] = options;
  }

  // Normalize unit prices for display/comparison metadata.
  for (const product of DEMO_PRODUCTS) {
    if (selected && !selected.has(product.id)) continue;
    for (const option of result[product.id] ?? []) {
      const normalized = normalizeUnitPriceSafe(option.price, product.unit, product.quantity);
      option.unitPrice = normalized?.amount ?? null;
      option.unitPriceBasis = normalized?.basis ?? null;
    }
  }

  return result;
}

function normalizeUnitPriceSafe(
  price: number,
  unit: string,
  quantity: number,
): { amount: number; basis: "kg" | "l" | "item" } | null {
  // Local copy to avoid import cycle; mirrors product-units.
  if (!Number.isFinite(price) || price < 0) return null;
  if (!Number.isFinite(quantity) || quantity <= 0) return null;
  if (unit === "g" || unit === "kg") {
    const kg = unit === "g" ? quantity / 1000 : quantity;
    return kg > 0 ? { amount: Math.round((price / kg) * 10000) / 10000, basis: "kg" } : null;
  }
  if (unit === "ml" || unit === "l") {
    const litres = unit === "ml" ? quantity / 1000 : quantity;
    return litres > 0 ? { amount: Math.round((price / litres) * 10000) / 10000, basis: "l" } : null;
  }
  return { amount: Math.round((price / quantity) * 10000) / 10000, basis: "item" };
}

export function demoProductName(productId: string, locale: string): string {
  const product = DEMO_PRODUCTS.find((item) => item.id === productId);
  if (!product) return productId;
  return locale === "ar" ? product.nameAr : product.nameEn;
}

export type { DemoProduct };