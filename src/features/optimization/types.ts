export type OptimizationStrategy =
  | "cheapest_basket"
  | "single_store"
  | "fewest_stores"
  | "preferred_stores";

export interface BasketCartItem {
  productId: string;
  nameEn: string;
  nameAr: string;
  quantity: number;
  unit?: string | null;
  productQuantity?: number | null;
}

export interface PriceOption {
  productId: string;
  supermarketId: string;
  supermarketName: string;
  branchId: string | null;
  branchName: string | null;
  branchEmirate: string | null;
  price: number;
  unitPrice: number | null;
  unitPriceBasis: "kg" | "l" | "item" | null;
  isOffer: boolean;
  validFrom: string | null;
  validTo: string | null;
  available: boolean;
  priceVerifiedAt: string | null;
  lastUpdated: string | null;
}

export interface OptimizationConstraints {
  maxStores: number;
  preferredSupermarketIds?: string[];
  travelCostByStore?: Record<string, number>;
  now?: string;
}

export interface BasketLine {
  productId: string;
  nameEn: string;
  nameAr: string;
  quantity: number;
  unit: string | null;
  productQuantity: number | null;
  chosen: PriceOption;
  lineTotal: number;
}

export interface BasketStoreGroup {
  supermarketId: string;
  supermarketName: string;
  branchId: string | null;
  branchName: string | null;
  items: BasketLine[];
  subtotal: number;
  travelCost: number;
  total: number;
}

export interface BasketOption {
  id: string;
  strategy: OptimizationStrategy;
  label: string;
  isComplete: boolean;
  storeCount: number;
  totalCost: number;
  travelCost: number;
  missingProductIds: string[];
  stores: BasketStoreGroup[];
  items: BasketLine[];
  priceTimestamp: string | null;
  savingsVsSingleStore: number | null;
  notes: string[];
}

export interface OptimizationResult {
  recommendedId: string | null;
  options: BasketOption[];
  baselineSingleStoreTotal: number | null;
  limitations: string[];
}