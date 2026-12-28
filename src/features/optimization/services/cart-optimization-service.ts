import type { CartItem } from "@/types";
import type { BasketCartItem } from "../types";
import { buildDemoPriceOptions } from "../lib/demo-price-options";
import { optimizeBasket } from "../lib/optimize-basket";

export interface OptimizeCartInput {
  items: CartItem[];
  maxStores?: number;
  preferredSupermarketIds?: string[];
  travelCostByStore?: Record<string, number>;
}

export function toBasketItems(items: CartItem[]): BasketCartItem[] {
  return items.map((item) => ({
    productId: item.productId,
    nameEn: item.nameEn,
    nameAr: item.nameAr,
    quantity: item.quantity,
    unit: item.unit ?? null,
    productQuantity: item.productQuantity ?? null,
  }));
}

export function optimizeCart(input: OptimizeCartInput) {
  const basketItems = toBasketItems(input.items);
  const productIds = basketItems.map((item) => item.productId);
  const options = buildDemoPriceOptions(productIds);
  return optimizeBasket(basketItems, options, {
    maxStores: input.maxStores ?? 3,
    preferredSupermarketIds: input.preferredSupermarketIds,
    travelCostByStore: input.travelCostByStore,
  });
}