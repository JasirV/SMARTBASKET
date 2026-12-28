import type { EmirateName } from "@/lib/emirates";
import type { ProductUnit, UnitPriceBasis } from "@/lib/product-units";

export const SEARCH_PAGE_SIZE = 12;

export const SEARCH_SORTS = [
  "relevance",
  "lowest_price",
  "highest_price",
  "largest_discount",
  "recently_updated",
] as const;

export type SearchSort = (typeof SEARCH_SORTS)[number];

export const SEARCH_OFFER_FILTERS = ["any", "with", "without"] as const;
export type OfferFilter = (typeof SEARCH_OFFER_FILTERS)[number];

export interface SearchQuery {
  q: string;
  emirate: EmirateName | null;
  supermarket: string | null;
  category: string | null;
  brand: string | null;
  unit: ProductUnit | null;
  minPrice: number | null;
  maxPrice: number | null;
  offer: OfferFilter;
  sort: SearchSort;
  page: number;
}

export interface FilterOption {
  value: string;
  label: string;
}

export interface SearchFilterOptions {
  supermarkets: FilterOption[];
  categories: FilterOption[];
  brands: FilterOption[];
  units: FilterOption[];
}

export interface SearchResultItem {
  productId: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  brand: string | null;
  barcode: string | null;
  unit: ProductUnit;
  quantity: number;
  quantityLabel: string;
  imageUrl: string | null;
  categorySlug: string | null;
  supermarketName: string;
  branchName: string | null;
  branchEmirate: string | null;
  lowestPrice: number;
  offerPrice: number | null;
  regularPrice: number | null;
  discountPercent: number | null;
  isOffer: boolean;
  priceVerifiedAt: string | null;
  lastUpdated: string;
  unitPrice: number;
  unitPriceBasis: UnitPriceBasis;
  storeCount: number;
  isDemo: boolean;
}

export interface SearchSuccess {
  ok: true;
  source: "supabase" | "demo";
  isDemo: boolean;
  items: SearchResultItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  filters: SearchFilterOptions;
}

export interface SearchFailure {
  ok: false;
  error: "search_failed";
}

export type SearchResult = SearchSuccess | SearchFailure;
