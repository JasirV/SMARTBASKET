import type { EmirateName } from "../../lib/emirates";
import type { ProductUnit } from "../../lib/product-units";

/** Shared types for the public SEO pages (UAE directory). */

export interface SeoStore {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string | null;
  descriptionAr: string | null;
  websiteUrl: string | null;
  logoUrl: string | null;
  displayOrder: number;
}

export interface SeoBranch {
  id: string;
  storeSlug: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  emirate: EmirateName;
  area: string | null;
  addressLine: string | null;
  latitude: number;
  longitude: number;
  phone: string | null;
  openingHours: string | null;
  hasIndoorMap: boolean;
}

export interface SeoCategory {
  slug: string;
  parentSlug: string | null;
  nameEn: string;
  nameAr: string;
  displayOrder: number;
}

export interface SeoProduct {
  id: string;
  slug: string;
  categorySlug: string | null;
  nameEn: string;
  nameAr: string;
  brand: string | null;
  barcode: string | null;
  unit: ProductUnit;
  quantity: number;
  imageUrl: string | null;
  descriptionEn: string | null;
  descriptionAr: string | null;
  updatedAt: string;
}

export interface SeoPriceRow {
  id: string;
  productSlug: string;
  storeSlug: string;
  branchId: string | null;
  price: number;
  updatedAt: string;
  verifiedAt: string | null;
  sourceUrl: string | null;
}

export interface SeoOffer {
  id: string;
  productSlug: string;
  storeSlug: string;
  branchId: string | null;
  flyerId: string | null;
  titleEn: string | null;
  titleAr: string | null;
  offerPrice: number;
  regularPrice: number | null;
  discountPercent: number | null;
  validFrom: string;
  validTo: string;
  isActive: boolean;
  updatedAt: string;
  verifiedAt: string | null;
  sourceUrl: string | null;
}

export interface SeoFlyerPage {
  pageNumber: number;
  imageUrl: string | null;
  widthPx: number | null;
  heightPx: number | null;
}

export interface SeoFlyer {
  id: string;
  storeSlug: string;
  titleEn: string;
  titleAr: string;
  descriptionEn: string | null;
  descriptionAr: string | null;
  status: "draft" | "published" | "archived";
  validFrom: string;
  validTo: string;
  coverImageUrl: string | null;
  sourceUrl: string | null;
  updatedAt: string;
  pages: SeoFlyerPage[];
}

export interface SeoCatalog {
  stores: SeoStore[];
  branches: SeoBranch[];
  categories: SeoCategory[];
  products: SeoProduct[];
  prices: SeoPriceRow[];
  offers: SeoOffer[];
  flyers: SeoFlyer[];
}
