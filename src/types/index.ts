/**
 * Shared domain types for SmartBasket UAE.
 * These types describe the planned data model. They do not contain data.
 */

export type Locale = "en" | "ar";

export type Emirate =
  | "Abu Dhabi"
  | "Dubai"
  | "Sharjah"
  | "Ajman"
  | "Umm Al Quwain"
  | "Ras Al Khaimah"
  | "Fujairah";

export interface Money {
  amount: number;
  currency: "AED";
}

export interface Supermarket {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  logoUrl?: string | null;
  websiteUrl?: string | null;
}

export interface Branch {
  id: string;
  supermarketId: string;
  nameEn: string;
  nameAr: string;
  emirate: Emirate;
  area?: string | null;
  latitude: number;
  longitude: number;
}

export interface Flyer {
  id: string;
  supermarketId: string;
  titleEn: string;
  titleAr: string;
  validFrom: string;
  validTo: string;
  coverImageUrl?: string | null;
  sourceUrl?: string | null;
}

export type ProductCategory =
  | "dairy"
  | "bakery"
  | "pantry"
  | "produce"
  | "beverages"
  | "meat"
  | "household"
  | "other";

export interface Product {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  category: ProductCategory;
  brand?: string | null;
  unitLabel?: string | null;
}

export interface Offer {
  id: string;
  flyerId?: string | null;
  productId: string;
  supermarketId: string;
  branchId?: string | null;
  price: Money;
  validFrom: string;
  validTo: string;
}

export interface CartItem {
  productId: string;
  nameEn: string;
  nameAr: string;
  quantity: number;
  supermarketName?: string | null;
  branchName?: string | null;
  price?: number | null;
  unit?: string | null;
  productQuantity?: number | null;
  addedAt?: string;
}
